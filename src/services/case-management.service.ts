
import { randomUUID } from "node:crypto";

import {
  CaseRecord,
  CaseActivity,
  AuditEvent
} from "../domain/models";

export type CreateCaseInput = {
  residentId: string;
  householdId?: string;
  title: string;
  description: string;
  priority: "low" | "normal" | "high" | "urgent";
  assignedTo?: string;
  dueAt?: string;
};

export type UpdateCaseInput = {
  title?: string;
  description?: string;
  priority?: "low" | "normal" | "high" | "urgent";
  assignedTo?: string;
  dueAt?: string;
};

export type CreateCaseActivityInput = {
  caseId: string;
  activityType:
    | "note"
    | "contact"
    | "assessment"
    | "status_change"
    | "referral_update"
    | "service_update";
  description: string;
  visibility: "internal" | "resident_visible";
};

export type CaseManagementRepository = {
  create(record: CaseRecord): Promise<CaseRecord>;

  findById(id: string): Promise<CaseRecord | null>;

  update(
    id: string,
    changes: Partial<CaseRecord>
  ): Promise<CaseRecord>;

  listByResident(residentId: string): Promise<CaseRecord[]>;

  addActivity(activity: CaseActivity): Promise<CaseActivity>;

  listActivities(caseId: string): Promise<CaseActivity[]>;
};

export type CaseResidentVerifier = {
  existsAndIsActive(residentId: string): Promise<boolean>;
};

export type CaseHouseholdVerifier = {
  belongsToResident(
    householdId: string,
    residentId: string
  ): Promise<boolean>;
};

export type CaseAuditService = {
  record(
    event: Omit<AuditEvent, "id" | "createdAt">
  ): Promise<void>;
};

export class CaseManagementError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NOT_FOUND"
      | "VALIDATION_ERROR"
      | "RESIDENT_UNAVAILABLE"
      | "HOUSEHOLD_MISMATCH"
      | "INVALID_TRANSITION"
  ) {
    super(message);
    this.name = "CaseManagementError";
  }
}

const ALLOWED_CASE_TRANSITIONS: Record<
  CaseRecord["status"],
  CaseRecord["status"][]
> = {
  open: ["in_progress", "on_hold", "closed"],
  in_progress: ["on_hold", "closed"],
  on_hold: ["open", "in_progress", "closed"],
  closed: ["open"]
};

function timestamp(): string {
  return new Date().toISOString();
}

function requireText(
  value: string,
  field: string,
  maxLength: number
): void {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > maxLength
  ) {
    throw new CaseManagementError(
      `${field} is required and must not exceed ${maxLength} characters`,
      "VALIDATION_ERROR"
    );
  }
}

export class CaseManagementService {
  constructor(
    private readonly repository: CaseManagementRepository,
    private readonly residentVerifier: CaseResidentVerifier,
    private readonly householdVerifier: CaseHouseholdVerifier,
    private readonly audit: CaseAuditService
  ) {}

  async createCase(
    input: CreateCaseInput,
    actorId: string
  ): Promise<CaseRecord> {
    requireText(input.residentId, "Resident ID", 128);
    requireText(input.title, "Case title", 160);
    requireText(input.description, "Case description", 5000);
    requireText(actorId, "Actor ID", 128);

    if (
      input.dueAt &&
      (
        Number.isNaN(Date.parse(input.dueAt)) ||
        Date.parse(input.dueAt) <= Date.now()
      )
    ) {
      throw new CaseManagementError(
        "Case due date must be a valid future date",
        "VALIDATION_ERROR"
      );
    }

    const residentExists =
      await this.residentVerifier.existsAndIsActive(
        input.residentId
      );

    if (!residentExists) {
      throw new CaseManagementError(
        "Resident does not exist or is inactive",
        "RESIDENT_UNAVAILABLE"
      );
    }

    if (input.householdId) {
      const householdMatches =
        await this.householdVerifier.belongsToResident(
          input.householdId,
          input.residentId
        );

      if (!householdMatches) {
        throw new CaseManagementError(
          "Household does not belong to the specified resident",
          "HOUSEHOLD_MISMATCH"
        );
      }
    }

    const createdAt = timestamp();

    const record: CaseRecord = {
      id: randomUUID(),
      residentId: input.residentId,
      householdId: input.householdId,
      title: input.title.trim(),
      description: input.description.trim(),
      status: "open",
      priority: input.priority,
      assignedTo: input.assignedTo,
      dueAt: input.dueAt,
      createdAt,
      updatedAt: createdAt,
      closedAt: undefined
    };

    const created = await this.repository.create(record);

    await this.audit.record({
      actorId,
      action: "case.created",
      entityType: "case",
      entityId: created.id,
      metadata: {
        residentId: created.residentId,
        priority: created.priority,
        status: created.status
      }
    });

    return created;
  }

  async getCase(
    caseId: string,
    actorId: string
  ): Promise<CaseRecord> {
    requireText(caseId, "Case ID", 128);
    requireText(actorId, "Actor ID", 128);

    const record = await this.repository.findById(caseId);

    if (!record) {
      throw new CaseManagementError(
        "Case not found",
        "NOT_FOUND"
      );
    }

    await this.audit.record({
      actorId,
      action: "case.viewed",
      entityType: "case",
      entityId: caseId,
      metadata: {}
    });

    return record;
  }

  async updateCase(
    caseId: string,
    input: UpdateCaseInput,
    actorId: string
  ): Promise<CaseRecord> {
    requireText(caseId, "Case ID", 128);
    requireText(actorId, "Actor ID", 128);

    const existing = await this.repository.findById(caseId);

    if (!existing) {
      throw new CaseManagementError(
        "Case not found",
        "NOT_FOUND"
      );
    }

    if (existing.status === "closed") {
      throw new CaseManagementError(
        "Closed cases cannot be edited",
        "INVALID_TRANSITION"
      );
    }

    if (input.title !== undefined) {
      requireText(input.title, "Case title", 160);
    }

    if (input.description !== undefined) {
      requireText(input.description, "Case description", 5000);
    }

    if (
      input.dueAt !== undefined &&
      (
        Number.isNaN(Date.parse(input.dueAt)) ||
        Date.parse(input.dueAt) <= Date.now()
      )
    ) {
      throw new CaseManagementError(
        "Case due date must be a valid future date",
        "VALIDATION_ERROR"
      );
    }

    const updated = await this.repository.update(
      caseId,
      {
        ...input,
        title: input.title?.trim(),
        description: input.description?.trim(),
        updatedAt: timestamp()
      }
    );

    await this.audit.record({
      actorId,
      action: "case.updated",
      entityType: "case",
      entityId: caseId,
      metadata: {
        changedFields: Object.keys(input)
      }
    });

    return updated;
  }

  async changeCaseStatus(
    caseId: string,
    nextStatus: CaseRecord["status"],
    actorId: string,
    reason?: string
  ): Promise<CaseRecord> {
    requireText(caseId, "Case ID", 128);
    requireText(actorId, "Actor ID", 128);

    const existing = await this.repository.findById(caseId);

    if (!existing) {
      throw new CaseManagementError(
        "Case not found",
        "NOT_FOUND"
      );
    }

    const allowed =
      ALLOWED_CASE_TRANSITIONS[existing.status];

    if (!allowed?.includes(nextStatus)) {
      throw new CaseManagementError(
        `Transition from ${existing.status} to ${nextStatus} is not permitted`,
        "INVALID_TRANSITION"
      );
    }

    if (reason && reason.length > 1000) {
      throw new CaseManagementError(
        "Status change reason cannot exceed 1000 characters",
        "VALIDATION_ERROR"
      );
    }

    const updatedAt = timestamp();

    const updated = await this.repository.update(
      caseId,
      {
        status: nextStatus,
        updatedAt,
        closedAt: nextStatus === "closed"
          ? updatedAt
          : undefined
      }
    );

    await this.audit.record({
      actorId,
      action: "case.status_changed",
      entityType: "case",
      entityId: caseId,
      metadata: {
        previousStatus: existing.status,
        newStatus: nextStatus,
        reason: reason?.slice(0, 1000)
      }
    });

    return updated;
  }

  async addActivity(
    input: CreateCaseActivityInput,
    actorId: string
  ): Promise<CaseActivity> {
    requireText(input.caseId, "Case ID", 128);
    requireText(input.description, "Activity description", 3000);
    requireText(actorId, "Actor ID", 128);

    const record = await this.repository.findById(input.caseId);

    if (!record) {
      throw new CaseManagementError(
        "Case not found",
        "NOT_FOUND"
      );
    }

    if (record.status === "closed") {
      throw new CaseManagementError(
        "Activities cannot be added to closed cases",
        "INVALID_TRANSITION"
      );
    }

    const activity: CaseActivity = {
      id: randomUUID(),
      caseId: input.caseId,
      actorId,
      activityType: input.activityType,
      description: input.description.trim(),
      visibility: input.visibility,
      createdAt: timestamp()
    };

    const created =
      await this.repository.addActivity(activity);

    await this.audit.record({
      actorId,
      action: "case.activity_added",
      entityType: "case",
      entityId: input.caseId,
      metadata: {
        activityId: created.id,
        activityType: created.activityType,
        visibility: created.visibility
      }
    });

    return created;
  }

  async listActivities(
    caseId: string,
    actorId: string
  ): Promise<CaseActivity[]> {
    requireText(caseId, "Case ID", 128);
    requireText(actorId, "Actor ID", 128);

    const record = await this.repository.findById(caseId);

    if (!record) {
      throw new CaseManagementError(
        "Case not found",
        "NOT_FOUND"
      );
    }

    await this.audit.record({
      actorId,
      action: "case.activities_viewed",
      entityType: "case",
      entityId: caseId,
      metadata: {}
    });

    return this.repository.listActivities(caseId);
  }

  async listForResident(
    residentId: string,
    actorId: string
  ): Promise<CaseRecord[]> {
    requireText(residentId, "Resident ID", 128);
    requireText(actorId, "Actor ID", 128);

    return this.repository.listByResident(residentId);
  }
}

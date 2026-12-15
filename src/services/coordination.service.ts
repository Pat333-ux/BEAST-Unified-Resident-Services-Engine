
import { randomUUID } from "node:crypto";

import {
  AuditEvent
} from "../domain/models";

export type CoordinationStatus =
  | "proposed"
  | "active"
  | "on_hold"
  | "completed"
  | "cancelled";

export type CoordinationParticipant = {
  id: string;
  organizationId: string;
  role: "lead" | "participant" | "observer";
  joinedAt: string;
  status: "invited" | "active" | "removed";
};

export type CoordinationRecord = {
  id: string;
  residentId: string;
  caseId: string;
  title: string;
  purpose: string;
  leadOrganizationId: string;
  participants: CoordinationParticipant[];
  status: CoordinationStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
};

export type CreateCoordinationInput = {
  residentId: string;
  caseId: string;
  title: string;
  purpose: string;
  leadOrganizationId: string;
  participantOrganizationIds: string[];
  consentId: string;
};

export type CoordinationRepository = {
  create(record: CoordinationRecord): Promise<CoordinationRecord>;

  findById(id: string): Promise<CoordinationRecord | null>;

  update(
    id: string,
    changes: Partial<CoordinationRecord>
  ): Promise<CoordinationRecord>;

  listByResident(residentId: string): Promise<CoordinationRecord[]>;

  listByOrganization(
    organizationId: string
  ): Promise<CoordinationRecord[]>;
};

export type CoordinationCaseVerifier = {
  belongsToResident(
    caseId: string,
    residentId: string
  ): Promise<boolean>;
};

export type CoordinationOrganizationVerifier = {
  existsAndIsActive(organizationId: string): Promise<boolean>;
};

export type CoordinationConsentVerifier = {
  hasValidCoordinationConsent(
    consentId: string,
    residentId: string,
    organizationIds: string[]
  ): Promise<boolean>;
};

export type CoordinationAuditService = {
  record(
    event: Omit<AuditEvent, "id" | "createdAt">
  ): Promise<void>;
};

export class CoordinationServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NOT_FOUND"
      | "VALIDATION_ERROR"
      | "CASE_MISMATCH"
      | "ORGANIZATION_UNAVAILABLE"
      | "CONSENT_REQUIRED"
      | "DUPLICATE_PARTICIPANT"
      | "INVALID_TRANSITION"
      | "NOT_PARTICIPANT"
  ) {
    super(message);
    this.name = "CoordinationServiceError";
  }
}

const ALLOWED_TRANSITIONS: Record<
  CoordinationStatus,
  CoordinationStatus[]
> = {
  proposed: ["active", "cancelled"],
  active: ["on_hold", "completed", "cancelled"],
  on_hold: ["active", "cancelled"],
  completed: [],
  cancelled: []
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
    throw new CoordinationServiceError(
      `${field} is required and must not exceed ${maxLength} characters`,
      "VALIDATION_ERROR"
    );
  }
}

export class CoordinationService {
  constructor(
    private readonly repository: CoordinationRepository,
    private readonly caseVerifier: CoordinationCaseVerifier,
    private readonly organizationVerifier: CoordinationOrganizationVerifier,
    private readonly consentVerifier: CoordinationConsentVerifier,
    private readonly audit: CoordinationAuditService
  ) {}

  async createCoordination(
    input: CreateCoordinationInput,
    actorId: string
  ): Promise<CoordinationRecord> {
    requireText(input.residentId, "Resident ID", 128);
    requireText(input.caseId, "Case ID", 128);
    requireText(input.title, "Coordination title", 160);
    requireText(input.purpose, "Coordination purpose", 1000);
    requireText(input.leadOrganizationId, "Lead organization ID", 128);
    requireText(input.consentId, "Consent ID", 128);
    requireText(actorId, "Actor ID", 128);

    if (
      !Array.isArray(input.participantOrganizationIds) ||
      input.participantOrganizationIds.length > 20
    ) {
      throw new CoordinationServiceError(
        "A maximum of 20 participating organizations is permitted",
        "VALIDATION_ERROR"
      );
    }

    const organizationIds = [
      input.leadOrganizationId,
      ...input.participantOrganizationIds
    ];

    if (new Set(organizationIds).size !== organizationIds.length) {
      throw new CoordinationServiceError(
        "An organization cannot be added more than once",
        "DUPLICATE_PARTICIPANT"
      );
    }

    const caseMatches =
      await this.caseVerifier.belongsToResident(
        input.caseId,
        input.residentId
      );

    if (!caseMatches) {
      throw new CoordinationServiceError(
        "The case does not belong to the specified resident",
        "CASE_MISMATCH"
      );
    }

    for (const organizationId of organizationIds) {
      const available =
        await this.organizationVerifier.existsAndIsActive(
          organizationId
        );

      if (!available) {
        throw new CoordinationServiceError(
          `Organization ${organizationId} is unavailable`,
          "ORGANIZATION_UNAVAILABLE"
        );
      }
    }

    const validConsent =
      await this.consentVerifier.hasValidCoordinationConsent(
        input.consentId,
        input.residentId,
        organizationIds
      );

    if (!validConsent) {
      throw new CoordinationServiceError(
        "Valid resident authorization is required for this coordination group",
        "CONSENT_REQUIRED"
      );
    }

    const createdAt = timestamp();

    const participants: CoordinationParticipant[] = [
      {
        id: randomUUID(),
        organizationId: input.leadOrganizationId,
        role: "lead",
        joinedAt: createdAt,
        status: "active"
      },
      ...input.participantOrganizationIds.map(
        organizationId => ({
          id: randomUUID(),
          organizationId,
          role: "participant" as const,
          joinedAt: createdAt,
          status: "active" as const
        })
      )
    ];

    const record: CoordinationRecord = {
      id: randomUUID(),
      residentId: input.residentId,
      caseId: input.caseId,
      title: input.title.trim(),
      purpose: input.purpose.trim(),
      leadOrganizationId: input.leadOrganizationId,
      participants,
      status: "proposed",
      createdBy: actorId,
      createdAt,
      updatedAt: createdAt
    };

    const created = await this.repository.create(record);

    await this.audit.record({
      actorId,
      action: "coordination.created",
      entityType: "case",
      entityId: created.id,
      metadata: {
        caseId: created.caseId,
        participantCount: participants.length
      }
    });

    return created;
  }

  async getCoordination(
    coordinationId: string,
    actorId: string,
    organizationId: string
  ): Promise<CoordinationRecord> {
    requireText(coordinationId, "Coordination ID", 128);
    requireText(actorId, "Actor ID", 128);
    requireText(organizationId, "Organization ID", 128);

    const record = await this.repository.findById(coordinationId);

    if (!record) {
      throw new CoordinationServiceError(
        "Coordination record not found",
        "NOT_FOUND"
      );
    }

    this.requireParticipant(record, organizationId);

    await this.audit.record({
      actorId,
      action: "coordination.viewed",
      entityType: "case",
      entityId: coordinationId,
      metadata: {
        organizationId
      }
    });

    return record;
  }

  async changeStatus(
    coordinationId: string,
    nextStatus: CoordinationStatus,
    actorId: string,
    organizationId: string
  ): Promise<CoordinationRecord> {
    const record = await this.repository.findById(coordinationId);

    if (!record) {
      throw new CoordinationServiceError(
        "Coordination record not found",
        "NOT_FOUND"
      );
    }

    this.requireParticipant(record, organizationId);

    if (
      record.leadOrganizationId !== organizationId
    ) {
      throw new CoordinationServiceError(
        "Only the lead organization may change coordination status",
        "NOT_PARTICIPANT"
      );
    }

    const allowed = ALLOWED_TRANSITIONS[record.status];

    if (!allowed?.includes(nextStatus)) {
      throw new CoordinationServiceError(
        `Transition from ${record.status} to ${nextStatus} is not permitted`,
        "INVALID_TRANSITION"
      );
    }

    const updatedAt = timestamp();

    const updated = await this.repository.update(
      coordinationId,
      {
        status: nextStatus,
        updatedAt,
        completedAt: nextStatus === "completed"
          ? updatedAt
          : undefined
      }
    );

    await this.audit.record({
      actorId,
      action: "coordination.status_changed",
      entityType: "case",
      entityId: coordinationId,
      metadata: {
        previousStatus: record.status,
        newStatus: nextStatus,
        organizationId
      }
    });

    return updated;
  }

  async listForOrganization(
    organizationId: string,
    actorId: string
  ): Promise<CoordinationRecord[]> {
    requireText(organizationId, "Organization ID", 128);
    requireText(actorId, "Actor ID", 128);

    return this.repository.listByOrganization(organizationId);
  }

  async listForResident(
    residentId: string,
    actorId: string
  ): Promise<CoordinationRecord[]> {
    requireText(residentId, "Resident ID", 128);
    requireText(actorId, "Actor ID", 128);

    return this.repository.listByResident(residentId);
  }

  private requireParticipant(
    record: CoordinationRecord,
    organizationId: string
  ): void {
    const participant = record.participants.find(
      item => item.organizationId === organizationId &&
        item.status === "active"
    );

    if (!participant) {
      throw new CoordinationServiceError(
        "Organization is not an active participant",
        "NOT_PARTICIPANT"
      );
    }
  }
}

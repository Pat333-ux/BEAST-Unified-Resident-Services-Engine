
import { randomUUID } from "node:crypto";

import {
  ServiceRequest,
  ServiceCategory,
  ServiceRequestStatus,
  PriorityLevel,
  AuditEvent
} from "../domain/models";

export type CreateServiceRequestInput = {
  residentId: string;
  householdId?: string;
  category: ServiceCategory;
  title: string;
  description: string;
  priority?: PriorityLevel;
  requestedOrganizationId?: string;
  dueAt?: string;
};

export type UpdateServiceRequestInput = {
  title?: string;
  description?: string;
  priority?: PriorityLevel;
  dueAt?: string;
};

export type ServiceRequestRepository = {
  create(
    request: ServiceRequest
  ): Promise<ServiceRequest>;

  findById(
    id: string
  ): Promise<ServiceRequest | null>;

  update(
    id: string,
    changes: Partial<ServiceRequest>
  ): Promise<ServiceRequest>;

  listByResident(
    residentId: string
  ): Promise<ServiceRequest[]>;

  listByOrganization(
    organizationId: string
  ): Promise<ServiceRequest[]>;
};

export type ServiceRequestResidentVerifier = {
  existsAndIsActive(
    residentId: string
  ): Promise<boolean>;
};

export type ServiceRequestOrganizationVerifier = {
  existsAndIsActive(
    organizationId: string
  ): Promise<boolean>;
};

export type ServiceRequestAuditService = {
  record(
    event: Omit<AuditEvent, "id" | "createdAt">
  ): Promise<void>;
};

export class ServiceRequestServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NOT_FOUND"
      | "VALIDATION_ERROR"
      | "RESIDENT_UNAVAILABLE"
      | "ORGANIZATION_UNAVAILABLE"
      | "INVALID_TRANSITION"
  ) {
    super(message);
    this.name = "ServiceRequestServiceError";
  }
}

const ALLOWED_TRANSITIONS: Record<
  ServiceRequestStatus,
  ServiceRequestStatus[]
> = {
  submitted: ["under_review", "cancelled"],
  under_review: ["assigned", "waiting_for_resident", "cancelled"],
  assigned: ["in_progress", "waiting_for_resident", "cancelled"],
  in_progress: ["waiting_for_resident", "resolved", "cancelled"],
  waiting_for_resident: ["under_review", "in_progress", "cancelled"],
  resolved: [],
  cancelled: []
};

function now(): string {
  return new Date().toISOString();
}

function requireText(
  value: string,
  field: string,
  maximumLength: number
): void {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > maximumLength
  ) {
    throw new ServiceRequestServiceError(
      `${field} is required and must not exceed ${maximumLength} characters`,
      "VALIDATION_ERROR"
    );
  }
}

export class ServiceRequestService {
  constructor(
    private readonly repository: ServiceRequestRepository,
    private readonly residentVerifier: ServiceRequestResidentVerifier,
    private readonly organizationVerifier: ServiceRequestOrganizationVerifier,
    private readonly audit: ServiceRequestAuditService
  ) {}

  async createRequest(
    input: CreateServiceRequestInput,
    actorId: string
  ): Promise<ServiceRequest> {
    requireText(input.residentId, "Resident ID", 128);
    requireText(input.title, "Title", 160);
    requireText(input.description, "Description", 5000);
    requireText(actorId, "Actor ID", 128);

    const residentAvailable =
      await this.residentVerifier.existsAndIsActive(
        input.residentId
      );

    if (!residentAvailable) {
      throw new ServiceRequestServiceError(
        "Resident does not exist or is inactive",
        "RESIDENT_UNAVAILABLE"
      );
    }

    if (input.requestedOrganizationId) {
      const organizationAvailable =
        await this.organizationVerifier.existsAndIsActive(
          input.requestedOrganizationId
        );

      if (!organizationAvailable) {
        throw new ServiceRequestServiceError(
          "Requested organization does not exist or is inactive",
          "ORGANIZATION_UNAVAILABLE"
        );
      }
    }

    if (
      input.dueAt &&
      Number.isNaN(Date.parse(input.dueAt))
    ) {
      throw new ServiceRequestServiceError(
        "Due date must be a valid date",
        "VALIDATION_ERROR"
      );
    }

    const timestamp = now();

    const request: ServiceRequest = {
      id: randomUUID(),
      residentId: input.residentId,
      householdId: input.householdId,
      category: input.category,
      title: input.title.trim(),
      description: input.description.trim(),
      status: "submitted",
      priority: input.priority ?? "normal",
      requestedOrganizationId:
        input.requestedOrganizationId,
      assignedOrganizationId: undefined,
      assignedTo: undefined,
      dueAt: input.dueAt,
      createdAt: timestamp,
      updatedAt: timestamp,
      resolvedAt: undefined
    };

    const created = await this.repository.create(request);

    await this.audit.record({
      actorId,
      action: "service_request.created",
      entityType: "service_request",
      entityId: created.id,
      metadata: {
        category: created.category,
        priority: created.priority,
        status: created.status
      }
    });

    return created;
  }

  async getRequest(
    requestId: string,
    actorId: string
  ): Promise<ServiceRequest> {
    requireText(requestId, "Request ID", 128);
    requireText(actorId, "Actor ID", 128);

    const request = await this.repository.findById(requestId);

    if (!request) {
      throw new ServiceRequestServiceError(
        "Service request not found",
        "NOT_FOUND"
      );
    }

    await this.audit.record({
      actorId,
      action: "service_request.viewed",
      entityType: "service_request",
      entityId: request.id,
      metadata: {}
    });

    return request;
  }

  async updateRequest(
    requestId: string,
    input: UpdateServiceRequestInput,
    actorId: string
  ): Promise<ServiceRequest> {
    const existing = await this.getRequest(requestId, actorId);

    if (existing.status === "resolved" || existing.status === "cancelled") {
      throw new ServiceRequestServiceError(
        "Closed service requests cannot be edited",
        "INVALID_TRANSITION"
      );
    }

    if (input.title !== undefined) {
      requireText(input.title, "Title", 160);
    }

    if (input.description !== undefined) {
      requireText(input.description, "Description", 5000);
    }

    if (
      input.dueAt !== undefined &&
      Number.isNaN(Date.parse(input.dueAt))
    ) {
      throw new ServiceRequestServiceError(
        "Due date must be a valid date",
        "VALIDATION_ERROR"
      );
    }

    const updated = await this.repository.update(
      requestId,
      {
        ...input,
        title: input.title?.trim(),
        description: input.description?.trim(),
        updatedAt: now()
      }
    );

    await this.audit.record({
      actorId,
      action: "service_request.updated",
      entityType: "service_request",
      entityId: requestId,
      metadata: {
        changedFields: Object.keys(input)
      }
    });

    return updated;
  }

  async changeStatus(
    requestId: string,
    nextStatus: ServiceRequestStatus,
    actorId: string,
    reason?: string
  ): Promise<ServiceRequest> {
    requireText(requestId, "Request ID", 128);
    requireText(actorId, "Actor ID", 128);

    const existing = await this.repository.findById(requestId);

    if (!existing) {
      throw new ServiceRequestServiceError(
        "Service request not found",
        "NOT_FOUND"
      );
    }

    const allowed = ALLOWED_TRANSITIONS[existing.status];

    if (!allowed?.includes(nextStatus)) {
      throw new ServiceRequestServiceError(
        `Status transition from ${existing.status} to ${nextStatus} is not permitted`,
        "INVALID_TRANSITION"
      );
    }

    const timestamp = now();

    const updated = await this.repository.update(
      requestId,
      {
        status: nextStatus,
        updatedAt: timestamp,
        resolvedAt:
          nextStatus === "resolved" ? timestamp : undefined
      }
    );

    await this.audit.record({
      actorId,
      action: "service_request.status_changed",
      entityType: "service_request",
      entityId: requestId,
      metadata: {
        previousStatus: existing.status,
        newStatus: nextStatus,
        reason: reason?.slice(0, 500)
      }
    });

    return updated;
  }

  async assignOrganization(
    requestId: string,
    organizationId: string,
    actorId: string
  ): Promise<ServiceRequest> {
    requireText(organizationId, "Organization ID", 128);
    requireText(actorId, "Actor ID", 128);

    const existing = await this.repository.findById(requestId);

    if (!existing) {
      throw new ServiceRequestServiceError(
        "Service request not found",
        "NOT_FOUND"
      );
    }

    if (
      existing.status === "resolved" ||
      existing.status === "cancelled"
    ) {
      throw new ServiceRequestServiceError(
        "Closed requests cannot be assigned",
        "INVALID_TRANSITION"
      );
    }

    const available =
      await this.organizationVerifier.existsAndIsActive(
        organizationId
      );

    if (!available) {
      throw new ServiceRequestServiceError(
        "Organization does not exist or is inactive",
        "ORGANIZATION_UNAVAILABLE"
      );
    }

    const timestamp = now();

    const updated = await this.repository.update(
      requestId,
      {
        assignedOrganizationId: organizationId,
        status: "assigned",
        updatedAt: timestamp
      }
    );

    await this.audit.record({
      actorId,
      action: "service_request.assigned",
      entityType: "service_request",
      entityId: requestId,
      metadata: {
        organizationId
      }
    });

    return updated;
  }

  async listForResident(
    residentId: string,
    actorId: string
  ): Promise<ServiceRequest[]> {
    requireText(residentId, "Resident ID", 128);
    requireText(actorId, "Actor ID", 128);

    return this.repository.listByResident(residentId);
  }

  async listForOrganization(
    organizationId: string,
    actorId: string
  ): Promise<ServiceRequest[]> {
    requireText(organizationId, "Organization ID", 128);
    requireText(actorId, "Actor ID", 128);

    return this.repository.listByOrganization(organizationId);
  }
}

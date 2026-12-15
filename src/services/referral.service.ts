
import { randomUUID } from "node:crypto";

import {
  ServiceReferral,
  ReferralStatus,
  AuditEvent
} from "../domain/models";

export type CreateReferralInput = {
  serviceRequestId: string;
  residentId: string;
  organizationId: string;
  notes?: string;
  consentId: string;
  expiresAt?: string;
};

export type UpdateReferralInput = {
  notes?: string;
  outcome?: string;
};

export type ReferralRepository = {
  create(referral: ServiceReferral): Promise<ServiceReferral>;

  findById(id: string): Promise<ServiceReferral | null>;

  update(
    id: string,
    changes: Partial<ServiceReferral>
  ): Promise<ServiceReferral>;

  listByResident(residentId: string): Promise<ServiceReferral[]>;

  listByOrganization(
    organizationId: string
  ): Promise<ServiceReferral[]>;

  findActiveByRequestAndOrganization(
    serviceRequestId: string,
    organizationId: string
  ): Promise<ServiceReferral | null>;
};

export type ReferralRequestVerifier = {
  belongsToResident(
    serviceRequestId: string,
    residentId: string
  ): Promise<boolean>;
};

export type ReferralOrganizationVerifier = {
  existsAndIsActive(organizationId: string): Promise<boolean>;
};

export type ReferralConsentVerifier = {
  hasValidReferralConsent(
    consentId: string,
    residentId: string,
    organizationId: string
  ): Promise<boolean>;
};

export type ReferralAuditService = {
  record(
    event: Omit<AuditEvent, "id" | "createdAt">
  ): Promise<void>;
};

export class ReferralServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NOT_FOUND"
      | "VALIDATION_ERROR"
      | "REQUEST_MISMATCH"
      | "ORGANIZATION_UNAVAILABLE"
      | "CONSENT_REQUIRED"
      | "DUPLICATE_REFERRAL"
      | "INVALID_TRANSITION"
      | "REFERRAL_EXPIRED"
  ) {
    super(message);
    this.name = "ReferralServiceError";
  }
}

const ALLOWED_TRANSITIONS: Record<
  ReferralStatus,
  ReferralStatus[]
> = {
  pending: ["sent", "cancelled"],
  sent: ["accepted", "declined", "cancelled", "expired"],
  accepted: ["in_progress", "declined", "cancelled"],
  in_progress: ["completed", "declined", "cancelled"],
  completed: [],
  declined: [],
  cancelled: [],
  expired: []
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
    throw new ReferralServiceError(
      `${field} is required and must not exceed ${maxLength} characters`,
      "VALIDATION_ERROR"
    );
  }
}

export class ReferralService {
  constructor(
    private readonly repository: ReferralRepository,
    private readonly requestVerifier: ReferralRequestVerifier,
    private readonly organizationVerifier: ReferralOrganizationVerifier,
    private readonly consentVerifier: ReferralConsentVerifier,
    private readonly audit: ReferralAuditService
  ) {}

  async createReferral(
    input: CreateReferralInput,
    actorId: string
  ): Promise<ServiceReferral> {
    requireText(input.serviceRequestId, "Service request ID", 128);
    requireText(input.residentId, "Resident ID", 128);
    requireText(input.organizationId, "Organization ID", 128);
    requireText(input.consentId, "Consent ID", 128);
    requireText(actorId, "Actor ID", 128);

    if (input.notes && input.notes.length > 2000) {
      throw new ReferralServiceError(
        "Referral notes cannot exceed 2000 characters",
        "VALIDATION_ERROR"
      );
    }

    if (
      input.expiresAt &&
      (
        Number.isNaN(Date.parse(input.expiresAt)) ||
        Date.parse(input.expiresAt) <= Date.now()
      )
    ) {
      throw new ReferralServiceError(
        "Referral expiration must be a valid future date",
        "VALIDATION_ERROR"
      );
    }

    const requestMatches =
      await this.requestVerifier.belongsToResident(
        input.serviceRequestId,
        input.residentId
      );

    if (!requestMatches) {
      throw new ReferralServiceError(
        "Service request does not belong to the specified resident",
        "REQUEST_MISMATCH"
      );
    }

    const organizationAvailable =
      await this.organizationVerifier.existsAndIsActive(
        input.organizationId
      );

    if (!organizationAvailable) {
      throw new ReferralServiceError(
        "Referral organization does not exist or is inactive",
        "ORGANIZATION_UNAVAILABLE"
      );
    }

    const consentValid =
      await this.consentVerifier.hasValidReferralConsent(
        input.consentId,
        input.residentId,
        input.organizationId
      );

    if (!consentValid) {
      throw new ReferralServiceError(
        "Valid resident authorization is required before sharing referral information",
        "CONSENT_REQUIRED"
      );
    }

    const duplicate =
      await this.repository.findActiveByRequestAndOrganization(
        input.serviceRequestId,
        input.organizationId
      );

    if (duplicate) {
      throw new ReferralServiceError(
        "An active referral already exists for this request and organization",
        "DUPLICATE_REFERRAL"
      );
    }

    const createdAt = timestamp();

    const referral: ServiceReferral = {
      id: randomUUID(),
      serviceRequestId: input.serviceRequestId,
      residentId: input.residentId,
      organizationId: input.organizationId,
      status: "pending",
      notes: input.notes?.trim(),
      consentId: input.consentId,
      createdAt,
      updatedAt: createdAt,
      sentAt: undefined,
      completedAt: undefined,
      expiresAt: input.expiresAt
    };

    const created = await this.repository.create(referral);

    await this.audit.record({
      actorId,
      action: "referral.created",
      entityType: "referral",
      entityId: created.id,
      metadata: {
        serviceRequestId: created.serviceRequestId,
        organizationId: created.organizationId,
        consentId: created.consentId
      }
    });

    return created;
  }

  async getReferral(
    referralId: string,
    actorId: string
  ): Promise<ServiceReferral> {
    requireText(referralId, "Referral ID", 128);
    requireText(actorId, "Actor ID", 128);

    const referral = await this.repository.findById(referralId);

    if (!referral) {
      throw new ReferralServiceError(
        "Referral not found",
        "NOT_FOUND"
      );
    }

    await this.audit.record({
      actorId,
      action: "referral.viewed",
      entityType: "referral",
      entityId: referral.id,
      metadata: {}
    });

    return referral;
  }

  async changeStatus(
    referralId: string,
    nextStatus: ReferralStatus,
    actorId: string,
    outcome?: string
  ): Promise<ServiceReferral> {
    requireText(referralId, "Referral ID", 128);
    requireText(actorId, "Actor ID", 128);

    if (outcome && outcome.length > 2000) {
      throw new ReferralServiceError(
        "Referral outcome cannot exceed 2000 characters",
        "VALIDATION_ERROR"
      );
    }

    const existing = await this.repository.findById(referralId);

    if (!existing) {
      throw new ReferralServiceError(
        "Referral not found",
        "NOT_FOUND"
      );
    }

    if (
      existing.expiresAt &&
      Date.parse(existing.expiresAt) <= Date.now() &&
      !["completed", "declined", "cancelled", "expired"].includes(
        existing.status
      )
    ) {
      throw new ReferralServiceError(
        "Referral has expired",
        "REFERRAL_EXPIRED"
      );
    }

    const allowed = ALLOWED_TRANSITIONS[existing.status];

    if (!allowed?.includes(nextStatus)) {
      throw new ReferralServiceError(
        `Transition from ${existing.status} to ${nextStatus} is not permitted`,
        "INVALID_TRANSITION"
      );
    }

    const updatedAt = timestamp();

    const updated = await this.repository.update(
      referralId,
      {
        status: nextStatus,
        updatedAt,
        sentAt: nextStatus === "sent"
          ? updatedAt
          : existing.sentAt,
        completedAt: nextStatus === "completed"
          ? updatedAt
          : existing.completedAt,
        outcome: outcome?.trim()
      }
    );

    await this.audit.record({
      actorId,
      action: "referral.status_changed",
      entityType: "referral",
      entityId: referralId,
      metadata: {
        previousStatus: existing.status,
        newStatus: nextStatus
      }
    });

    return updated;
  }

  async updateReferral(
    referralId: string,
    input: UpdateReferralInput,
    actorId: string
  ): Promise<ServiceReferral> {
    requireText(referralId, "Referral ID", 128);
    requireText(actorId, "Actor ID", 128);

    const existing = await this.repository.findById(referralId);

    if (!existing) {
      throw new ReferralServiceError(
        "Referral not found",
        "NOT_FOUND"
      );
    }

    if (
      ["completed", "declined", "cancelled", "expired"].includes(
        existing.status
      )
    ) {
      throw new ReferralServiceError(
        "Closed referrals cannot be edited",
        "INVALID_TRANSITION"
      );
    }

    if (input.notes !== undefined && input.notes.length > 2000) {
      throw new ReferralServiceError(
        "Referral notes cannot exceed 2000 characters",
        "VALIDATION_ERROR"
      );
    }

    if (input.outcome !== undefined && input.outcome.length > 2000) {
      throw new ReferralServiceError(
        "Referral outcome cannot exceed 2000 characters",
        "VALIDATION_ERROR"
      );
    }

    const updated = await this.repository.update(
      referralId,
      {
        notes: input.notes?.trim(),
        outcome: input.outcome?.trim(),
        updatedAt: timestamp()
      }
    );

    await this.audit.record({
      actorId,
      action: "referral.updated",
      entityType: "referral",
      entityId: referralId,
      metadata: {
        changedFields: Object.keys(input)
      }
    });

    return updated;
  }

  async listForResident(
    residentId: string,
    actorId: string
  ): Promise<ServiceReferral[]> {
    requireText(residentId, "Resident ID", 128);
    requireText(actorId, "Actor ID", 128);

    return this.repository.listByResident(residentId);
  }

  async listForOrganization(
    organizationId: string,
    actorId: string
  ): Promise<ServiceReferral[]> {
    requireText(organizationId, "Organization ID", 128);
    requireText(actorId, "Actor ID", 128);

    return this.repository.listByOrganization(organizationId);
  }
}

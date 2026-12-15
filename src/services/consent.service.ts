
import { randomUUID } from "node:crypto";

import {
  ResidentConsent,
  AuditEvent
} from "../domain/models";

export type CreateConsentInput = {
  residentId: string;
  organizationId?: string;
  purpose: string;
  dataCategories: string[];
  grantedAt?: string;
  expiresAt?: string;
};

export type RevokeConsentInput = {
  consentId: string;
  reason: string;
};

export type ConsentRepository = {
  create(consent: ResidentConsent): Promise<ResidentConsent>;

  findById(id: string): Promise<ResidentConsent | null>;

  update(
    id: string,
    changes: Partial<ResidentConsent>
  ): Promise<ResidentConsent>;

  listByResident(
    residentId: string
  ): Promise<ResidentConsent[]>;
};

export type ConsentResidentVerifier = {
  existsAndIsActive(residentId: string): Promise<boolean>;
};

export type ConsentOrganizationVerifier = {
  existsAndIsActive(organizationId: string): Promise<boolean>;
};

export type ConsentAuditService = {
  record(
    event: Omit<AuditEvent, "id" | "createdAt">
  ): Promise<void>;
};

export class ConsentServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NOT_FOUND"
      | "VALIDATION_ERROR"
      | "RESIDENT_UNAVAILABLE"
      | "ORGANIZATION_UNAVAILABLE"
      | "CONSENT_INACTIVE"
      | "CONSENT_EXPIRED"
      | "CONSENT_REVOKED"
      | "PURPOSE_MISMATCH"
      | "DATA_CATEGORY_NOT_AUTHORIZED"
  ) {
    super(message);
    this.name = "ConsentServiceError";
  }
}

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
    throw new ConsentServiceError(
      `${field} is required and must not exceed ${maxLength} characters`,
      "VALIDATION_ERROR"
    );
  }
}

export class ConsentService {
  constructor(
    private readonly repository: ConsentRepository,
    private readonly residentVerifier: ConsentResidentVerifier,
    private readonly organizationVerifier: ConsentOrganizationVerifier,
    private readonly audit: ConsentAuditService
  ) {}

  async grantConsent(
    input: CreateConsentInput,
    actorId: string
  ): Promise<ResidentConsent> {
    requireText(input.residentId, "Resident ID", 128);
    requireText(input.purpose, "Consent purpose", 500);
    requireText(actorId, "Actor ID", 128);

    if (
      !Array.isArray(input.dataCategories) ||
      input.dataCategories.length === 0 ||
      input.dataCategories.length > 30
    ) {
      throw new ConsentServiceError(
        "At least one and no more than 30 data categories must be selected",
        "VALIDATION_ERROR"
      );
    }

    const categories = [
      ...new Set(input.dataCategories.map(value => value.trim()))
    ];

    if (
      categories.some(
        value => value.length === 0 || value.length > 100
      )
    ) {
      throw new ConsentServiceError(
        "Data category names must be between 1 and 100 characters",
        "VALIDATION_ERROR"
      );
    }

    const residentExists =
      await this.residentVerifier.existsAndIsActive(
        input.residentId
      );

    if (!residentExists) {
      throw new ConsentServiceError(
        "Resident does not exist or is inactive",
        "RESIDENT_UNAVAILABLE"
      );
    }

    if (input.organizationId) {
      const organizationExists =
        await this.organizationVerifier.existsAndIsActive(
          input.organizationId
        );

      if (!organizationExists) {
        throw new ConsentServiceError(
          "Organization does not exist or is inactive",
          "ORGANIZATION_UNAVAILABLE"
        );
      }
    }

    const grantedAt = input.grantedAt ?? timestamp();

    if (Number.isNaN(Date.parse(grantedAt))) {
      throw new ConsentServiceError(
        "Consent grant date is invalid",
        "VALIDATION_ERROR"
      );
    }

    if (
      input.expiresAt &&
      (
        Number.isNaN(Date.parse(input.expiresAt)) ||
        Date.parse(input.expiresAt) <= Date.parse(grantedAt)
      )
    ) {
      throw new ConsentServiceError(
        "Consent expiration must occur after the grant date",
        "VALIDATION_ERROR"
      );
    }

    const consent: ResidentConsent = {
      id: randomUUID(),
      residentId: input.residentId,
      organizationId: input.organizationId,
      purpose: input.purpose.trim(),
      dataCategories: categories,
      status: "active",
      grantedAt,
      expiresAt: input.expiresAt,
      revokedAt: undefined,
      createdAt: timestamp(),
      updatedAt: timestamp()
    };

    const created = await this.repository.create(consent);

    await this.audit.record({
      actorId,
      action: "consent.granted",
      entityType: "consent",
      entityId: created.id,
      metadata: {
        residentId: created.residentId,
        organizationId: created.organizationId,
        purpose: created.purpose,
        dataCategories: created.dataCategories
      }
    });

    return created;
  }

  async revokeConsent(
    input: RevokeConsentInput,
    actorId: string
  ): Promise<ResidentConsent> {
    requireText(input.consentId, "Consent ID", 128);
    requireText(input.reason, "Revocation reason", 1000);
    requireText(actorId, "Actor ID", 128);

    const existing = await this.repository.findById(
      input.consentId
    );

    if (!existing) {
      throw new ConsentServiceError(
        "Consent record not found",
        "NOT_FOUND"
      );
    }

    if (existing.status === "revoked") {
      return existing;
    }

    const revokedAt = timestamp();

    const updated = await this.repository.update(
      input.consentId,
      {
        status: "revoked",
        revokedAt,
        updatedAt: revokedAt
      }
    );

    await this.audit.record({
      actorId,
      action: "consent.revoked",
      entityType: "consent",
      entityId: input.consentId,
      metadata: {
        reason: input.reason.trim(),
        residentId: existing.residentId
      }
    });

    return updated;
  }

  async verifyConsent(
    consentId: string,
    residentId: string,
    organizationId: string,
    purpose: string,
    requestedDataCategories: string[],
    actorId: string
  ): Promise<boolean> {
    requireText(consentId, "Consent ID", 128);
    requireText(residentId, "Resident ID", 128);
    requireText(organizationId, "Organization ID", 128);
    requireText(purpose, "Purpose", 500);
    requireText(actorId, "Actor ID", 128);

    const consent = await this.repository.findById(consentId);

    if (!consent) {
      throw new ConsentServiceError(
        "Consent record not found",
        "NOT_FOUND"
      );
    }

    if (consent.residentId !== residentId) {
      throw new ConsentServiceError(
        "Consent does not belong to this resident",
        "CONSENT_INACTIVE"
      );
    }

    if (consent.status === "revoked") {
      throw new ConsentServiceError(
        "Consent has been revoked",
        "CONSENT_REVOKED"
      );
    }

    if (consent.status !== "active") {
      throw new ConsentServiceError(
        "Consent is not active",
        "CONSENT_INACTIVE"
      );
    }

    if (
      consent.expiresAt &&
      Date.parse(consent.expiresAt) <= Date.now()
    ) {
      throw new ConsentServiceError(
        "Consent has expired",
        "CONSENT_EXPIRED"
      );
    }

    if (
      consent.organizationId &&
      consent.organizationId !== organizationId
    ) {
      throw new ConsentServiceError(
        "Consent does not authorize this organization",
        "PURPOSE_MISMATCH"
      );
    }

    if (
      consent.purpose.trim().toLowerCase() !==
      purpose.trim().toLowerCase()
    ) {
      throw new ConsentServiceError(
        "Requested purpose does not match the authorized purpose",
        "PURPOSE_MISMATCH"
      );
    }

    const authorizedCategories = new Set(
      consent.dataCategories
    );

    const unauthorized = requestedDataCategories.some(
      category => !authorizedCategories.has(category)
    );

    if (unauthorized) {
      throw new ConsentServiceError(
        "Requested information includes unauthorized data categories",
        "DATA_CATEGORY_NOT_AUTHORIZED"
      );
    }

    await this.audit.record({
      actorId,
      action: "consent.verified",
      entityType: "consent",
      entityId: consentId,
      metadata: {
        organizationId,
        purpose,
        requestedDataCategories
      }
    });

    return true;
  }

  async getConsent(
    consentId: string,
    actorId: string
  ): Promise<ResidentConsent> {
    requireText(consentId, "Consent ID", 128);
    requireText(actorId, "Actor ID", 128);

    const consent = await this.repository.findById(consentId);

    if (!consent) {
      throw new ConsentServiceError(
        "Consent record not found",
        "NOT_FOUND"
      );
    }

    await this.audit.record({
      actorId,
      action: "consent.viewed",
      entityType: "consent",
      entityId: consentId,
      metadata: {}
    });

    return consent;
  }

  async listForResident(
    residentId: string,
    actorId: string
  ): Promise<ResidentConsent[]> {
    requireText(residentId, "Resident ID", 128);
    requireText(actorId, "Actor ID", 128);

    return this.repository.listByResident(residentId);
  }
}

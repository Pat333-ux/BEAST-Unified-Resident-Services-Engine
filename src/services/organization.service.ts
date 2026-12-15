
import { randomUUID } from "node:crypto";

import {
  ServiceOrganization,
  AuditEvent,
  ServiceCategory
} from "../domain/models";

export type CreateOrganizationInput = {
  name: string;
  description: string;
  organizationType: ServiceOrganization["organizationType"];
  serviceCategories: ServiceCategory[];
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  phone?: string;
  email?: string;
  website?: string;
  acceptingReferrals?: boolean;
};

export type UpdateOrganizationInput = Partial<
  Omit<CreateOrganizationInput, "organizationType">
> & {
  organizationType?: ServiceOrganization["organizationType"];
};

export type OrganizationSearchFilters = {
  serviceCategory?: ServiceCategory;
  organizationType?: ServiceOrganization["organizationType"];
  city?: string;
  state?: string;
  acceptingReferrals?: boolean;
  activeOnly?: boolean;
};

export type OrganizationRepository = {
  create(
    organization: ServiceOrganization
  ): Promise<ServiceOrganization>;

  findById(
    id: string
  ): Promise<ServiceOrganization | null>;

  update(
    id: string,
    changes: Partial<ServiceOrganization>
  ): Promise<ServiceOrganization>;

  search(
    filters: OrganizationSearchFilters
  ): Promise<ServiceOrganization[]>;

  findByName(name: string): Promise<ServiceOrganization | null>;
};

export type OrganizationAuditService = {
  record(
    event: Omit<AuditEvent, "id" | "createdAt">
  ): Promise<void>;
};

export class OrganizationServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NOT_FOUND"
      | "VALIDATION_ERROR"
      | "DUPLICATE_ORGANIZATION"
      | "INVALID_CONTACT"
  ) {
    super(message);
    this.name = "OrganizationServiceError";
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
    throw new OrganizationServiceError(
      `${field} is required and must not exceed ${maxLength} characters`,
      "VALIDATION_ERROR"
    );
  }
}

function validateOptionalEmail(email?: string): void {
  if (
    email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new OrganizationServiceError(
      "Organization email address is invalid",
      "INVALID_CONTACT"
    );
  }
}

function validateOptionalUrl(url?: string): void {
  if (!url) return;

  try {
    const parsed = new URL(url);

    if (!["https:", "http:"].includes(parsed.protocol)) {
      throw new Error("Unsupported protocol");
    }
  } catch {
    throw new OrganizationServiceError(
      "Organization website must be a valid HTTP or HTTPS URL",
      "INVALID_CONTACT"
    );
  }
}

export class OrganizationService {
  constructor(
    private readonly repository: OrganizationRepository,
    private readonly audit: OrganizationAuditService
  ) {}

  async createOrganization(
    input: CreateOrganizationInput,
    actorId: string
  ): Promise<ServiceOrganization> {
    requireText(input.name, "Organization name", 160);
    requireText(input.description, "Description", 3000);
    requireText(actorId, "Actor ID", 128);

    if (
      !Array.isArray(input.serviceCategories) ||
      input.serviceCategories.length === 0
    ) {
      throw new OrganizationServiceError(
        "At least one service category is required",
        "VALIDATION_ERROR"
      );
    }

    validateOptionalEmail(input.email);
    validateOptionalUrl(input.website);

    if (
      input.postalCode &&
      !/^\d{5}(-\d{4})?$/.test(input.postalCode)
    ) {
      throw new OrganizationServiceError(
        "Postal code must use a valid US ZIP code format",
        "VALIDATION_ERROR"
      );
    }

    const duplicate = await this.repository.findByName(
      input.name.trim()
    );

    if (duplicate) {
      throw new OrganizationServiceError(
        "An organization with this name already exists",
        "DUPLICATE_ORGANIZATION"
      );
    }

    const createdAt = timestamp();

    const organization: ServiceOrganization = {
      id: randomUUID(),
      name: input.name.trim(),
      description: input.description.trim(),
      organizationType: input.organizationType,
      serviceCategories: [
        ...new Set(input.serviceCategories)
      ],
      address: input.address?.trim(),
      city: input.city?.trim(),
      state: input.state?.trim(),
      postalCode: input.postalCode,
      phone: input.phone?.trim(),
      email: input.email?.trim().toLowerCase(),
      website: input.website?.trim(),
      acceptingReferrals: input.acceptingReferrals ?? false,
      status: "active",
      createdAt,
      updatedAt: createdAt
    };

    const created = await this.repository.create(organization);

    await this.audit.record({
      actorId,
      action: "organization.created",
      entityType: "service_request",
      entityId: created.id,
      metadata: {
        organizationName: created.name,
        organizationType: created.organizationType
      }
    });

    return created;
  }

  async getOrganization(
    organizationId: string,
    actorId: string
  ): Promise<ServiceOrganization> {
    requireText(organizationId, "Organization ID", 128);
    requireText(actorId, "Actor ID", 128);

    const organization =
      await this.repository.findById(organizationId);

    if (!organization) {
      throw new OrganizationServiceError(
        "Organization not found",
        "NOT_FOUND"
      );
    }

    await this.audit.record({
      actorId,
      action: "organization.viewed",
      entityType: "service_request",
      entityId: organizationId,
      metadata: {}
    });

    return organization;
  }

  async updateOrganization(
    organizationId: string,
    input: UpdateOrganizationInput,
    actorId: string
  ): Promise<ServiceOrganization> {
    requireText(organizationId, "Organization ID", 128);
    requireText(actorId, "Actor ID", 128);

    const existing =
      await this.repository.findById(organizationId);

    if (!existing) {
      throw new OrganizationServiceError(
        "Organization not found",
        "NOT_FOUND"
      );
    }

    if (input.name !== undefined) {
      requireText(input.name, "Organization name", 160);
    }

    if (input.description !== undefined) {
      requireText(input.description, "Description", 3000);
    }

    validateOptionalEmail(input.email);
    validateOptionalUrl(input.website);

    const updated = await this.repository.update(
      organizationId,
      {
        ...input,
        name: input.name?.trim(),
        description: input.description?.trim(),
        email: input.email?.trim().toLowerCase(),
        updatedAt: timestamp()
      }
    );

    await this.audit.record({
      actorId,
      action: "organization.updated",
      entityType: "service_request",
      entityId: organizationId,
      metadata: {
        changedFields: Object.keys(input)
      }
    });

    return updated;
  }

  async searchOrganizations(
    filters: OrganizationSearchFilters,
    actorId: string
  ): Promise<ServiceOrganization[]> {
    requireText(actorId, "Actor ID", 128);

    return this.repository.search({
      ...filters,
      activeOnly: filters.activeOnly ?? true
    });
  }

  async deactivateOrganization(
    organizationId: string,
    actorId: string,
    reason: string
  ): Promise<ServiceOrganization> {
    requireText(organizationId, "Organization ID", 128);
    requireText(actorId, "Actor ID", 128);
    requireText(reason, "Deactivation reason", 1000);

    const existing =
      await this.repository.findById(organizationId);

    if (!existing) {
      throw new OrganizationServiceError(
        "Organization not found",
        "NOT_FOUND"
      );
    }

    const updated = await this.repository.update(
      organizationId,
      {
        status: "inactive",
        acceptingReferrals: false,
        updatedAt: timestamp()
      }
    );

    await this.audit.record({
      actorId,
      action: "organization.deactivated",
      entityType: "service_request",
      entityId: organizationId,
      metadata: {
        reason: reason.trim()
      }
    });

    return updated;
  }
}

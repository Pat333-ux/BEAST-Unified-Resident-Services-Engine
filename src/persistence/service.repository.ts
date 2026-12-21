
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Service Repository Contract
 *
 * Defines persistence operations for the service catalog.
 */

import type {
  EntityId,
  PaginatedResult,
  Repository,
} from "./repository.types.js";

export type ServiceCategory =
  | "FOOD_ASSISTANCE"
  | "HOUSING"
  | "HEALTHCARE"
  | "MENTAL_HEALTH"
  | "UTILITY_ASSISTANCE"
  | "CHILDCARE"
  | "TRANSPORTATION"
  | "EMPLOYMENT"
  | "EDUCATION"
  | "FAMILY_SUPPORT"
  | "LEGAL_ASSISTANCE"
  | "OTHER";

export type ServiceStatus =
  | "DRAFT"
  | "ACTIVE"
  | "PAUSED"
  | "UNAVAILABLE"
  | "ARCHIVED";

export interface ServiceRecord {
  id: EntityId;
  agencyId: EntityId;
  name: string;
  description: string;
  category: ServiceCategory;
  status: ServiceStatus;
  supportedRegions: string[];
  eligibilitySummary?: string;
  applicationRequired: boolean;
  referralRequired: boolean;
  appointmentRequired: boolean;
  documentationRequired: boolean;
  capacity?: number;
  enrollmentCount: number;
  contactEmail?: string;
  contactPhone?: string;
  website?: string;
  availableFrom?: Date;
  availableUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateServiceInput = Omit<
  ServiceRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateServiceInput = Partial<
  Omit<ServiceRecord, "id" | "agencyId" | "createdAt" | "updatedAt">
>;

export interface ServiceSearchOptions {
  agencyId?: EntityId;
  category?: ServiceCategory;
  status?: ServiceStatus;
  region?: string;
  applicationRequired?: boolean;
  referralRequired?: boolean;
  appointmentRequired?: boolean;
  availableOnly?: boolean;
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface ServiceRepository
  extends Repository<
    ServiceRecord,
    CreateServiceInput,
    UpdateServiceInput
  > {
  findByAgency(
    agencyId: EntityId
  ): Promise<ServiceRecord[]>;

  findByCategory(
    category: ServiceCategory
  ): Promise<ServiceRecord[]>;

  findByRegion(
    region: string
  ): Promise<ServiceRecord[]>;

  findAvailableServices(): Promise<ServiceRecord[]>;

  searchServices(
    options: ServiceSearchOptions
  ): Promise<PaginatedResult<ServiceRecord>>;

  updateServiceStatus(
    serviceId: EntityId,
    status: ServiceStatus,
    actorId: string
  ): Promise<ServiceRecord>;

  updateEnrollmentCount(
    serviceId: EntityId,
    enrollmentCount: number,
    actorId: string
  ): Promise<ServiceRecord>;
}

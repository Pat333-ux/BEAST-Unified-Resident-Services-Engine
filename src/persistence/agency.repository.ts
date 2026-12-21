
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Agency Repository Contract
 *
 * Defines persistence operations for participating
 * agencies and community service organizations.
 */

import type {
  EntityId,
  PaginatedResult,
  Repository,
} from "./repository.types.js";

export type AgencyType =
  | "GOVERNMENT"
  | "NONPROFIT"
  | "HEALTHCARE"
  | "COMMUNITY_ORGANIZATION"
  | "FAITH_BASED_ORGANIZATION"
  | "PRIVATE_PROVIDER"
  | "OTHER";

export type AgencyStatus =
  | "PENDING"
  | "ACTIVE"
  | "SUSPENDED"
  | "INACTIVE"
  | "ARCHIVED";

export interface AgencyRecord {
  id: EntityId;
  name: string;
  legalName?: string;
  type: AgencyType;
  status: AgencyStatus;
  description?: string;
  website?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  serviceCategories: string[];
  supportedRegions: string[];
  acceptsReferrals: boolean;
  verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateAgencyInput = Omit<
  AgencyRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateAgencyInput = Partial<
  Omit<AgencyRecord, "id" | "createdAt" | "updatedAt">
>;

export interface AgencySearchOptions {
  name?: string;
  type?: AgencyType;
  status?: AgencyStatus;
  serviceCategory?: string;
  region?: string;
  acceptsReferrals?: boolean;
  verificationStatus?: AgencyRecord["verificationStatus"];
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface AgencyRepository
  extends Repository<
    AgencyRecord,
    CreateAgencyInput,
    UpdateAgencyInput
  > {
  findByName(name: string): Promise<AgencyRecord[]>;

  findActiveAgencies(): Promise<AgencyRecord[]>;

  findVerifiedAgencies(): Promise<AgencyRecord[]>;

  findByServiceCategory(
    category: string
  ): Promise<AgencyRecord[]>;

  findByRegion(region: string): Promise<AgencyRecord[]>;

  searchAgencies(
    options: AgencySearchOptions
  ): Promise<PaginatedResult<AgencyRecord>>;

  updateAgencyStatus(
    agencyId: EntityId,
    status: AgencyStatus,
    actorId: string
  ): Promise<AgencyRecord>;

  updateVerificationStatus(
    agencyId: EntityId,
    status: AgencyRecord["verificationStatus"],
    actorId: string
  ): Promise<AgencyRecord>;
}

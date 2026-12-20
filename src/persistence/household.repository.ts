
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Household Repository Contract
 *
 * Provides household-level persistence operations.
 */

import type {
  EntityId,
  PaginatedResult,
  Repository,
} from "./repository.types.js";

export interface HouseholdRecord {
  id: EntityId;
  householdName?: string;
  primaryResidentId: EntityId;
  memberIds: EntityId[];
  householdSize: number;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  housingStatus?: string;
  preferredLanguage?: string;
  accessibilityRequirements?: string[];
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  createdAt: Date;
  updatedAt: Date;
}

export type CreateHouseholdInput = Omit<
  HouseholdRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateHouseholdInput = Partial<
  Omit<HouseholdRecord, "id" | "createdAt" | "updatedAt">
>;

export interface HouseholdSearchOptions {
  primaryResidentId?: EntityId;
  memberId?: EntityId;
  city?: string;
  state?: string;
  postalCode?: string;
  housingStatus?: string;
  status?: HouseholdRecord["status"];
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface HouseholdRepository
  extends Repository<
    HouseholdRecord,
    CreateHouseholdInput,
    UpdateHouseholdInput
  > {
  findByPrimaryResident(
    residentId: EntityId
  ): Promise<HouseholdRecord | null>;

  findByMember(
    residentId: EntityId
  ): Promise<HouseholdRecord[]>;

  searchHouseholds(
    options: HouseholdSearchOptions
  ): Promise<PaginatedResult<HouseholdRecord>>;

  addMember(
    householdId: EntityId,
    residentId: EntityId,
    actorId: string
  ): Promise<HouseholdRecord>;

  removeMember(
    householdId: EntityId,
    residentId: EntityId,
    actorId: string
  ): Promise<HouseholdRecord>;

  changePrimaryResident(
    householdId: EntityId,
    residentId: EntityId,
    actorId: string
  ): Promise<HouseholdRecord>;

  updateHouseholdStatus(
    householdId: EntityId,
    status: HouseholdRecord["status"],
    actorId: string
  ): Promise<HouseholdRecord>;
}

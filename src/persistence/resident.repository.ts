
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Resident Repository Contract
 *
 * Defines resident-specific persistence operations.
 */

import type {
  EntityId,
  PaginatedResult,
  QueryOptions,
  Repository,
} from "./repository.types.js";

export interface ResidentRecord {
  id: EntityId;
  firstName: string;
  lastName: string;
  preferredName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: Date;
  preferredLanguage?: string;
  accessibilityRequirements?: string[];
  householdId?: EntityId;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  createdAt: Date;
  updatedAt: Date;
}

export type CreateResidentInput = Omit<
  ResidentRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateResidentInput = Partial<
  Omit<ResidentRecord, "id" | "createdAt" | "updatedAt">
>;

export interface ResidentSearchOptions {
  name?: string;
  email?: string;
  phone?: string;
  householdId?: EntityId;
  status?: ResidentRecord["status"];
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface ResidentRepository
  extends Repository<
    ResidentRecord,
    CreateResidentInput,
    UpdateResidentInput
  > {
  findByEmail(email: string): Promise<ResidentRecord | null>;

  findByPhone(phone: string): Promise<ResidentRecord | null>;

  findByHouseholdId(
    householdId: EntityId
  ): Promise<ResidentRecord[]>;

  searchResidents(
    options: ResidentSearchOptions
  ): Promise<PaginatedResult<ResidentRecord>>;

  updateResidentStatus(
    residentId: EntityId,
    status: ResidentRecord["status"],
    actorId: string
  ): Promise<ResidentRecord>;

  getActiveResidents(
    options?: QueryOptions<ResidentRecord>
  ): Promise<PaginatedResult<ResidentRecord>>;
}

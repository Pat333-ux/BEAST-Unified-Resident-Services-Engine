
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Benefit Repository Contract
 *
 * Defines benefit record persistence and retrieval operations.
 */

import type {
  EntityId,
  PaginatedResult,
  Repository,
} from "./repository.types.js";

export type BenefitProgram =
  | "SNAP"
  | "MEDICAID"
  | "LIHEAP"
  | "TANF"
  | "CHIP"
  | "HOUSING_ASSISTANCE"
  | "WIC"
  | "UNEMPLOYMENT"
  | "OTHER";

export type BenefitStatus =
  | "NOT_STARTED"
  | "DRAFT"
  | "SUBMITTED"
  | "PENDING"
  | "APPROVED"
  | "DENIED"
  | "ACTIVE"
  | "SUSPENDED"
  | "CLOSED"
  | "EXPIRED";

export interface BenefitRecord {
  id: EntityId;
  residentId: EntityId;
  householdId?: EntityId;
  program: BenefitProgram;
  status: BenefitStatus;
  agencyId?: EntityId;
  applicationReference?: string;
  submittedAt?: Date;
  decisionAt?: Date;
  effectiveAt?: Date;
  expiresAt?: Date;
  renewalDueAt?: Date;
  monthlyAmount?: number;
  currency?: string;
  verificationSource?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateBenefitInput = Omit<
  BenefitRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateBenefitInput = Partial<
  Omit<BenefitRecord, "id" | "residentId" | "createdAt" | "updatedAt">
>;

export interface BenefitSearchOptions {
  residentId?: EntityId;
  householdId?: EntityId;
  program?: BenefitProgram;
  status?: BenefitStatus;
  agencyId?: EntityId;
  renewalDueBefore?: Date;
  renewalDueAfter?: Date;
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface BenefitRepository
  extends Repository<
    BenefitRecord,
    CreateBenefitInput,
    UpdateBenefitInput
  > {
  findByResident(
    residentId: EntityId
  ): Promise<BenefitRecord[]>;

  findByHousehold(
    householdId: EntityId
  ): Promise<BenefitRecord[]>;

  findByProgram(
    program: BenefitProgram
  ): Promise<BenefitRecord[]>;

  searchBenefits(
    options: BenefitSearchOptions
  ): Promise<PaginatedResult<BenefitRecord>>;

  findUpcomingRenewals(
    withinDays: number
  ): Promise<BenefitRecord[]>;

  updateBenefitStatus(
    benefitId: EntityId,
    status: BenefitStatus,
    actorId: string
  ): Promise<BenefitRecord>;
}

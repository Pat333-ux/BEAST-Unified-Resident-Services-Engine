
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Case Repository Contract
 *
 * Defines persistence operations for unified
 * resident and household case management.
 */

import type {
  EntityId,
  PaginatedResult,
  Repository,
} from "./repository.types.js";

export type CaseStatus =
  | "DRAFT"
  | "OPEN"
  | "ASSESSMENT"
  | "ACTIVE"
  | "PENDING"
  | "ON_HOLD"
  | "RESOLVED"
  | "CLOSED"
  | "CANCELLED";

export type CasePriority =
  | "LOW"
  | "NORMAL"
  | "HIGH"
  | "URGENT"
  | "CRITICAL";

export interface CaseRecord {
  id: EntityId;
  caseNumber: string;
  residentId: EntityId;
  householdId?: EntityId;
  assignedAgencyId?: EntityId;
  assignedWorkerId?: EntityId;
  status: CaseStatus;
  priority: CasePriority;
  summary: string;
  benefitIds: EntityId[];
  referralIds: EntityId[];
  serviceIds: EntityId[];
  identifiedNeedIds: EntityId[];
  openedAt?: Date;
  lastReviewedAt?: Date;
  nextReviewAt?: Date;
  resolvedAt?: Date;
  closedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateCaseInput = Omit<
  CaseRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateCaseInput = Partial<
  Omit<CaseRecord, "id" | "caseNumber" | "createdAt" | "updatedAt">
>;

export interface CaseSearchOptions {
  residentId?: EntityId;
  householdId?: EntityId;
  assignedAgencyId?: EntityId;
  assignedWorkerId?: EntityId;
  status?: CaseStatus;
  priority?: CasePriority;
  reviewDueBefore?: Date;
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface CaseRepository
  extends Repository<
    CaseRecord,
    CreateCaseInput,
    UpdateCaseInput
  > {
  findByCaseNumber(
    caseNumber: string
  ): Promise<CaseRecord | null>;

  findByResident(
    residentId: EntityId
  ): Promise<CaseRecord[]>;

  findByHousehold(
    householdId: EntityId
  ): Promise<CaseRecord[]>;

  findByAssignedAgency(
    agencyId: EntityId
  ): Promise<CaseRecord[]>;

  findByAssignedWorker(
    workerId: EntityId
  ): Promise<CaseRecord[]>;

  searchCases(
    options: CaseSearchOptions
  ): Promise<PaginatedResult<CaseRecord>>;

  updateCaseStatus(
    caseId: EntityId,
    status: CaseStatus,
    actorId: string
  ): Promise<CaseRecord>;

  assignCase(
    caseId: EntityId,
    agencyId: EntityId,
    workerId: EntityId,
    actorId: string
  ): Promise<CaseRecord>;

  findCasesDueForReview(
    before: Date
  ): Promise<CaseRecord[]>;

  attachBenefit(
    caseId: EntityId,
    benefitId: EntityId,
    actorId: string
  ): Promise<CaseRecord>;

  attachReferral(
    caseId: EntityId,
    referralId: EntityId,
    actorId: string
  ): Promise<CaseRecord>;

  attachHouseholdNeed(
    caseId: EntityId,
    needId: EntityId,
    actorId: string
  ): Promise<CaseRecord>;
}

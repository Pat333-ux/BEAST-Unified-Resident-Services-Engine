
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Referral Repository Contract
 *
 * Defines persistence operations for coordinated
 * resident and household service referrals.
 */

import type {
  EntityId,
  PaginatedResult,
  Repository,
} from "./repository.types.js";

export type ReferralStatus =
  | "DRAFT"
  | "PENDING_CONSENT"
  | "READY"
  | "SENT"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "DECLINED"
  | "CANCELLED"
  | "CLOSED";

export type ReferralPriority =
  | "LOW"
  | "NORMAL"
  | "HIGH"
  | "URGENT";

export interface ReferralRecord {
  id: EntityId;
  residentId: EntityId;
  householdId?: EntityId;
  caseId?: EntityId;
  sourceAgencyId?: EntityId;
  destinationAgencyId: EntityId;
  serviceId?: EntityId;
  category: string;
  status: ReferralStatus;
  priority: ReferralPriority;
  consentRecordId?: EntityId;
  sentAt?: Date;
  acceptedAt?: Date;
  completedAt?: Date;
  followUpAt?: Date;
  outcomeNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateReferralInput = Omit<
  ReferralRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateReferralInput = Partial<
  Omit<
    ReferralRecord,
    "id" | "residentId" | "createdAt" | "updatedAt"
  >
>;

export interface ReferralSearchOptions {
  residentId?: EntityId;
  householdId?: EntityId;
  caseId?: EntityId;
  sourceAgencyId?: EntityId;
  destinationAgencyId?: EntityId;
  status?: ReferralStatus;
  priority?: ReferralPriority;
  category?: string;
  followUpBefore?: Date;
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface ReferralRepository
  extends Repository<
    ReferralRecord,
    CreateReferralInput,
    UpdateReferralInput
  > {
  findByResident(
    residentId: EntityId
  ): Promise<ReferralRecord[]>;

  findByHousehold(
    householdId: EntityId
  ): Promise<ReferralRecord[]>;

  findByCase(
    caseId: EntityId
  ): Promise<ReferralRecord[]>;

  findByAgency(
    agencyId: EntityId
  ): Promise<ReferralRecord[]>;

  searchReferrals(
    options: ReferralSearchOptions
  ): Promise<PaginatedResult<ReferralRecord>>;

  updateReferralStatus(
    referralId: EntityId,
    status: ReferralStatus,
    actorId: string
  ): Promise<ReferralRecord>;

  findPendingFollowUps(
    before: Date
  ): Promise<ReferralRecord[]>;

  recordReferralOutcome(
    referralId: EntityId,
    outcomeNotes: string,
    actorId: string
  ): Promise<ReferralRecord>;
}

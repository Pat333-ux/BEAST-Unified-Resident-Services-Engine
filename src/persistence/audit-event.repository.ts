
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Audit Event Repository Contract
 *
 * Defines immutable audit-event persistence operations.
 */

import type {
  EntityId,
  PaginatedResult,
} from "./repository.types.js";

export type AuditEventOutcome =
  | "SUCCESS"
  | "FAILURE"
  | "DENIED";

export interface AuditEventRecord {
  id: EntityId;
  actorId: string;
  actorType: "RESIDENT" | "AGENCY_USER" | "SYSTEM" | "ADMINISTRATOR";
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: AuditEventOutcome;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  previousHash?: string;
  eventHash?: string;
  occurredAt: Date;
}

export interface CreateAuditEventInput {
  actorId: string;
  actorType: AuditEventRecord["actorType"];
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: AuditEventOutcome;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

export interface AuditEventSearchOptions {
  actorId?: string;
  actorType?: AuditEventRecord["actorType"];
  action?: string;
  resourceType?: string;
  resourceId?: string;
  outcome?: AuditEventOutcome;
  correlationId?: string;
  occurredAfter?: Date;
  occurredBefore?: Date;
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface AuditEventRepository {
  /**
   * Append a new audit event.
   * Existing events must never be modified through this interface.
   */
  append(
    event: CreateAuditEventInput
  ): Promise<AuditEventRecord>;

  findById(
    id: EntityId
  ): Promise<AuditEventRecord | null>;

  search(
    options: AuditEventSearchOptions
  ): Promise<PaginatedResult<AuditEventRecord>>;

  findByResource(
    resourceType: string,
    resourceId: string
  ): Promise<AuditEventRecord[]>;

  findByActor(
    actorId: string
  ): Promise<AuditEventRecord[]>;

  findLatest(
    limit: number
  ): Promise<AuditEventRecord[]>;

  verifyEventChain(
    resourceId?: string
  ): Promise<{
    valid: boolean;
    checkedEvents: number;
    firstInvalidEventId?: EntityId;
  }>;
}

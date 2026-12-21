
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Notification Repository Contract
 *
 * Defines persistence operations for resident notifications.
 */

import type {
  EntityId,
  PaginatedResult,
} from "./repository.types.js";

export type NotificationType =
  | "APPLICATION_UPDATE"
  | "BENEFIT_RENEWAL"
  | "DOCUMENT_REQUEST"
  | "REFERRAL_UPDATE"
  | "APPOINTMENT_REMINDER"
  | "DEADLINE_REMINDER"
  | "CASE_UPDATE"
  | "SERVICE_ALERT"
  | "GENERAL";

export type NotificationChannel =
  | "EMAIL"
  | "SMS"
  | "IN_APP"
  | "POSTAL";

export type NotificationStatus =
  | "DRAFT"
  | "QUEUED"
  | "SENT"
  | "DELIVERED"
  | "FAILED"
  | "CANCELLED"
  | "READ";

export interface NotificationRecord {
  id: EntityId;
  residentId: EntityId;
  householdId?: EntityId;
  caseId?: EntityId;
  type: NotificationType;
  channel: NotificationChannel;
  status: NotificationStatus;
  subject: string;
  message: string;
  scheduledAt?: Date;
  sentAt?: Date;
  deliveredAt?: Date;
  readAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  actionRequired: boolean;
  actionDueAt?: Date;
  correlationId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateNotificationInput = Omit<
  NotificationRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateNotificationInput = Partial<
  Pick<
    NotificationRecord,
    | "status"
    | "scheduledAt"
    | "sentAt"
    | "deliveredAt"
    | "readAt"
    | "failedAt"
    | "failureReason"
  >
>;

export interface NotificationSearchOptions {
  residentId?: EntityId;
  householdId?: EntityId;
  caseId?: EntityId;
  type?: NotificationType;
  channel?: NotificationChannel;
  status?: NotificationStatus;
  actionRequired?: boolean;
  dueBefore?: Date;
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface NotificationRepository {
  create(
    data: CreateNotificationInput
  ): Promise<NotificationRecord>;

  findById(
    id: EntityId
  ): Promise<NotificationRecord | null>;

  findByResident(
    residentId: EntityId
  ): Promise<NotificationRecord[]>;

  findByHousehold(
    householdId: EntityId
  ): Promise<NotificationRecord[]>;

  search(
    options: NotificationSearchOptions
  ): Promise<PaginatedResult<NotificationRecord>>;

  update(
    id: EntityId,
    data: UpdateNotificationInput
  ): Promise<NotificationRecord>;

  findScheduled(
    before: Date
  ): Promise<NotificationRecord[]>;

  findPendingActions(
    residentId: EntityId
  ): Promise<NotificationRecord[]>;

  markAsRead(
    id: EntityId,
    residentId: EntityId
  ): Promise<NotificationRecord>;

  cancel(
    id: EntityId,
    actorId: string,
    reason: string
  ): Promise<boolean>;
}

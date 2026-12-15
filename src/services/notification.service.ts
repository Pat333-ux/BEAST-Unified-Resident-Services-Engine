
import { randomUUID } from "node:crypto";

export type NotificationChannel =
  | "email"
  | "sms"
  | "in_app";

export type NotificationStatus =
  | "queued"
  | "processing"
  | "sent"
  | "delivered"
  | "failed"
  | "cancelled";

export type NotificationCategory =
  | "application_update"
  | "referral_update"
  | "case_update"
  | "appointment"
  | "document_request"
  | "deadline_reminder"
  | "service_alert"
  | "account_security";

export interface NotificationRequest {
  residentId: string;
  category: NotificationCategory;
  channel: NotificationChannel;
  subject?: string;
  message: string;
  scheduledAt?: string;
  expiresAt?: string;
  idempotencyKey: string;
}

export interface NotificationRecord {
  id: string;
  residentId: string;
  category: NotificationCategory;
  channel: NotificationChannel;
  subject: string | null;
  message: string;
  status: NotificationStatus;
  scheduledAt: string;
  expiresAt: string | null;
  idempotencyKey: string;
  attempts: number;
  providerMessageId: string | null;
  failureCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRepository {
  createIfAbsent(
    record: NotificationRecord
  ): Promise<{
    record: NotificationRecord;
    created: boolean;
  }>;

  findById(id: string): Promise<NotificationRecord | null>;

  update(
    id: string,
    changes: Partial<NotificationRecord>
  ): Promise<NotificationRecord>;

  claimDue(
    now: string,
    limit: number
  ): Promise<NotificationRecord[]>;
}

export interface NotificationConsentVerifier {
  canContact(
    residentId: string,
    channel: NotificationChannel,
    category: NotificationCategory
  ): Promise<boolean>;
}

export interface NotificationProviderResult {
  providerMessageId: string;
}

export interface NotificationProvider {
  send(
    notification: NotificationRecord
  ): Promise<NotificationProviderResult>;
}

export interface NotificationAuditService {
  record(event: {
    actorId: string;
    action: string;
    entityType: "resident";
    entityId: string;
    metadata: Record<string, unknown>;
  }): Promise<unknown>;
}

const MAX_MESSAGE_LENGTH = 2_000;
const MAX_SUBJECT_LENGTH = 160;
const MAX_BATCH_SIZE = 100;
const MAX_ATTEMPTS = 5;

function requireText(
  value: string,
  field: string,
  maximum: number
): void {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > maximum
  ) {
    throw new Error(`Invalid notification ${field}.`);
  }
}

function validateDate(
  value: string,
  field: string
): number {
  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    throw new Error(`Invalid notification ${field}.`);
  }

  return timestamp;
}

export class NotificationService {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly consentVerifier: NotificationConsentVerifier,
    private readonly providers: Record<
      NotificationChannel,
      NotificationProvider
    >,
    private readonly audit: NotificationAuditService
  ) {}

  /**
   * Creates a notification after checking the resident's
   * communication permissions.
   */
  async queue(
    request: NotificationRequest,
    actorId: string
  ): Promise<NotificationRecord> {
    requireText(request.residentId, "resident ID", 200);
    requireText(request.message, "message", MAX_MESSAGE_LENGTH);
    requireText(request.idempotencyKey, "idempotency key", 200);
    requireText(actorId, "actor ID", 200);

    if (
      request.subject &&
      request.subject.length > MAX_SUBJECT_LENGTH
    ) {
      throw new Error("Notification subject is too long.");
    }

    if (
      request.scheduledAt &&
      validateDate(request.scheduledAt, "schedule") < 0
    ) {
      throw new Error("Invalid notification schedule.");
    }

    const scheduledAt =
      request.scheduledAt ?? new Date().toISOString();

    const scheduledTimestamp = validateDate(
      scheduledAt,
      "schedule"
    );

    if (request.expiresAt) {
      const expiration = validateDate(
        request.expiresAt,
        "expiration"
      );

      if (expiration <= scheduledTimestamp) {
        throw new Error(
          "Notification expiration must follow its schedule."
        );
      }
    }

    const allowed = await this.consentVerifier.canContact(
      request.residentId,
      request.channel,
      request.category
    );

    if (!allowed) {
      throw new Error(
        "Resident communication permission is not available."
      );
    }

    const now = new Date().toISOString();

    const record: NotificationRecord = {
      id: randomUUID(),
      residentId: request.residentId,
      category: request.category,
      channel: request.channel,
      subject: request.subject ?? null,
      message: request.message,
      status: "queued",
      scheduledAt,
      expiresAt: request.expiresAt ?? null,
      idempotencyKey: request.idempotencyKey,
      attempts: 0,
      providerMessageId: null,
      failureCode: null,
      createdAt: now,
      updatedAt: now
    };

    const result = await this.repository.createIfAbsent(record);

    if (result.created) {
      await this.audit.record({
        actorId,
        action: "notification.queued",
        entityType: "resident",
        entityId: request.residentId,
        metadata: {
          notificationId: result.record.id,
          channel: request.channel,
          category: request.category
        }
      });
    }

    return result.record;
  }

  /**
   * Processes due notifications.
   *
   * The repository must claim records atomically so multiple workers
   * cannot process the same notification simultaneously.
   */
  async processDue(limit = 25): Promise<{
    processed: number;
    sent: number;
    failed: number;
  }> {
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > MAX_BATCH_SIZE
    ) {
      throw new Error("Invalid notification batch size.");
    }

    const now = new Date().toISOString();

    const dueNotifications = await this.repository.claimDue(
      now,
      limit
    );

    let sent = 0;
    let failed = 0;

    for (const notification of dueNotifications) {
      try {
        if (
          notification.expiresAt &&
          validateDate(notification.expiresAt, "expiration") <=
            Date.now()
        ) {
          await this.repository.update(notification.id, {
            status: "cancelled",
            updatedAt: new Date().toISOString()
          });

          continue;
        }

        const stillAllowed =
          await this.consentVerifier.canContact(
            notification.residentId,
            notification.channel,
            notification.category
          );

        if (!stillAllowed) {
          await this.repository.update(notification.id, {
            status: "cancelled",
            updatedAt: new Date().toISOString()
          });

          continue;
        }

        const updated = await this.repository.update(
          notification.id,
          {
            status: "processing",
            attempts: notification.attempts + 1,
            updatedAt: new Date().toISOString()
          }
        );

        const result = await this.providers[
          notification.channel
        ].send(updated);

        await this.repository.update(notification.id, {
          status: "sent",
          providerMessageId: result.providerMessageId,
          failureCode: null,
          updatedAt: new Date().toISOString()
        });

        sent++;
      } catch {
        const attempts = notification.attempts + 1;

        await this.repository.update(notification.id, {
          status:
            attempts >= MAX_ATTEMPTS ? "failed" : "queued",
          attempts,
          failureCode: "DELIVERY_ATTEMPT_FAILED",
          updatedAt: new Date().toISOString()
        });

        failed++;
      }
    }

    return {
      processed: dueNotifications.length,
      sent,
      failed
    };
  }

  async getNotification(
    notificationId: string
  ): Promise<NotificationRecord | null> {
    requireText(notificationId, "ID", 200);

    return this.repository.findById(notificationId);
  }
}

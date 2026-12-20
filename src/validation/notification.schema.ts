
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Notification Validation Schema
 *
 * Standardizes resident notifications, reminders,
 * application updates, and service coordination alerts.
 *
 * This schema validates notification records.
 * Delivery and communication permissions are
 * enforced separately.
 */

export const NotificationTypeSchema = z.enum([
  "APPLICATION_RECEIVED",
  "APPLICATION_UPDATE",
  "DOCUMENT_REQUIRED",
  "DOCUMENT_VERIFIED",
  "DOCUMENT_REJECTED",
  "DEADLINE_REMINDER",
  "BENEFIT_STATUS_UPDATE",
  "REFERRAL_UPDATE",
  "SERVICE_APPOINTMENT",
  "CASE_UPDATE",
  "GENERAL_NOTICE",
]);

export const NotificationChannelSchema = z.enum([
  "EMAIL",
  "SMS",
  "IN_APP",
  "POSTAL_MAIL",
]);

export const NotificationStatusSchema = z.enum([
  "PENDING",
  "QUEUED",
  "SENT",
  "DELIVERED",
  "FAILED",
  "CANCELLED",
]);

export const NotificationSchema = z.object({

  notificationId: z.string().uuid(),

  residentId: z.string().uuid(),

  caseId: z.string().uuid().optional(),

  benefitId: z.string().uuid().optional(),

  referralId: z.string().uuid().optional(),

  notificationType: NotificationTypeSchema,

  channel: NotificationChannelSchema,

  status: NotificationStatusSchema.default("PENDING"),

  subject: z.string().min(2).max(200),

  message: z.string().min(2).max(3000),

  scheduledAt: z.coerce.date().optional(),

  sentAt: z.coerce.date().optional(),

  deliveredAt: z.coerce.date().optional(),

  failureReason: z.string().max(500).optional(),

  requiresAction: z.boolean().default(false),

  actionDueDate: z.coerce.date().optional(),

  deliveryReference: z.string().max(200).optional(),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),

}).superRefine((notification, context) => {

  if (
    notification.requiresAction &&
    !notification.actionDueDate
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["actionDueDate"],
      message: "Action-required notifications need a due date.",
    });
  }

  if (
    notification.status === "SENT" &&
    !notification.sentAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["sentAt"],
      message: "Sent notifications require a sent timestamp.",
    });
  }

  if (
    notification.status === "DELIVERED" &&
    (!notification.sentAt || !notification.deliveredAt)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["deliveredAt"],
      message: "Delivered notifications require sent and delivered timestamps.",
    });
  }

  if (
    notification.deliveredAt &&
    notification.sentAt &&
    notification.deliveredAt < notification.sentAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["deliveredAt"],
      message: "Delivery cannot precede sending.",
    });
  }

  if (
    notification.status === "FAILED" &&
    !notification.failureReason
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["failureReason"],
      message: "Failed notifications require a failure reason.",
    });
  }

  if (notification.updatedAt < notification.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }

});

export type NotificationInput = z.input<
  typeof NotificationSchema
>;

export type NotificationRecord = z.infer<
  typeof NotificationSchema
>;

export type NotificationType = z.infer<
  typeof NotificationTypeSchema
>;

export type NotificationChannel = z.infer<
  typeof NotificationChannelSchema
>;

export type NotificationStatus = z.infer<
  typeof NotificationStatusSchema
>;

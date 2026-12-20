
import { z } from "zod";

export const ResidentMessageTypeSchema = z.enum([
  "GENERAL",
  "APPOINTMENT",
  "BENEFIT_UPDATE",
  "DOCUMENT_REQUEST",
  "REFERRAL_UPDATE",
  "DEADLINE_REMINDER",
  "SUPPORT_PLAN_UPDATE",
  "AGENCY_COMMUNICATION",
  "SYSTEM_NOTIFICATION",
]);

export const ResidentMessageStatusSchema = z.enum([
  "DRAFT",
  "QUEUED",
  "SENT",
  "DELIVERED",
  "READ",
  "FAILED",
  "CANCELLED",
]);

export const ResidentMessageChannelSchema = z.enum([
  "IN_APP",
  "EMAIL",
  "SMS",
  "LETTER",
]);

export const ResidentMessageSchema = z
  .object({
    id: z.string().uuid(),

    residentId: z.string().uuid(),

    householdId: z.string().uuid().optional(),

    caseId: z.string().uuid().optional(),

    senderUserId: z.string().uuid().optional(),

    senderAgencyId: z.string().uuid().optional(),

    type: ResidentMessageTypeSchema,

    status: ResidentMessageStatusSchema.default("DRAFT"),

    channel: ResidentMessageChannelSchema,

    subject: z.string().trim().min(3).max(200),

    body: z.string().trim().min(1).max(10000),

    requiresResponse: z.boolean().default(false),

    responseDueAt: z.string().datetime({ offset: true }).optional(),

    scheduledAt: z.string().datetime({ offset: true }).optional(),

    sentAt: z.string().datetime({ offset: true }).optional(),

    deliveredAt: z.string().datetime({ offset: true }).optional(),

    readAt: z.string().datetime({ offset: true }).optional(),

    failedAt: z.string().datetime({ offset: true }).optional(),

    failureReason: z.string().trim().max(1000).optional(),

    relatedDeadlineId: z.string().uuid().optional(),

    relatedAppointmentId: z.string().uuid().optional(),

    relatedReferralId: z.string().uuid().optional(),

    relatedTaskId: z.string().uuid().optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((message, context) => {
    if (
      message.requiresResponse &&
      !message.responseDueAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["responseDueAt"],
        message:
          "Messages requiring a response must include a response deadline.",
      });
    }

    if (
      ["SENT", "DELIVERED", "READ"].includes(message.status) &&
      !message.sentAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sentAt"],
        message:
          "Sent, delivered, and read messages require a sent timestamp.",
      });
    }

    if (
      ["DELIVERED", "READ"].includes(message.status) &&
      !message.deliveredAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deliveredAt"],
        message:
          "Delivered and read messages require a delivery timestamp.",
      });
    }

    if (
      message.status === "READ" &&
      !message.readAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["readAt"],
        message: "Read messages require a read timestamp.",
      });
    }

    if (
      message.status === "FAILED" &&
      (!message.failedAt || !message.failureReason)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["failureReason"],
        message:
          "Failed messages require a timestamp and failure reason.",
      });
    }

    if (
      message.deliveredAt &&
      message.sentAt &&
      new Date(message.deliveredAt).getTime() <
        new Date(message.sentAt).getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deliveredAt"],
        message: "Delivery cannot precede sending.",
      });
    }

    if (
      message.readAt &&
      message.deliveredAt &&
      new Date(message.readAt).getTime() <
        new Date(message.deliveredAt).getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["readAt"],
        message: "Reading cannot precede delivery.",
      });
    }

    if (message.updatedAt < message.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message:
          "Updated timestamp cannot precede creation timestamp.",
      });
    }
  });

export type ResidentMessage = z.infer<
  typeof ResidentMessageSchema
>;

export type ResidentMessageType = z.infer<
  typeof ResidentMessageTypeSchema
>;

export type ResidentMessageStatus = z.infer<
  typeof ResidentMessageStatusSchema
>;

export type ResidentMessageChannel = z.infer<
  typeof ResidentMessageChannelSchema
>;

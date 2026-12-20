
import { z } from "zod";

export const DeadlineTypeSchema = z.enum([
  "APPLICATION_SUBMISSION",
  "DOCUMENT_SUBMISSION",
  "BENEFIT_RENEWAL",
  "INTERVIEW",
  "HEARING",
  "APPEAL",
  "RECERTIFICATION",
  "FOLLOW_UP",
  "APPOINTMENT",
  "OTHER",
]);

export const DeadlineStatusSchema = z.enum([
  "UPCOMING",
  "DUE_SOON",
  "OVERDUE",
  "COMPLETED",
  "CANCELLED",
  "WAIVED",
]);

export const DeadlinePrioritySchema = z.enum([
  "LOW",
  "NORMAL",
  "HIGH",
  "CRITICAL",
]);

export const DeadlineSchema = z
  .object({
    id: z.string().uuid(),

    residentId: z.string().uuid(),

    householdId: z.string().uuid().optional(),

    caseId: z.string().uuid().optional(),

    benefitId: z.string().uuid().optional(),

    referralId: z.string().uuid().optional(),

    type: DeadlineTypeSchema,

    title: z.string().trim().min(3).max(160),

    description: z.string().trim().max(2000).optional(),

    dueAt: z.string().datetime({ offset: true }),

    status: DeadlineStatusSchema.default("UPCOMING"),

    priority: DeadlinePrioritySchema.default("NORMAL"),

    assignedAgencyId: z.string().uuid().optional(),

    assignedWorkerId: z.string().uuid().optional(),

    reminderEnabled: z.boolean().default(true),

    reminderLeadDays: z
      .array(z.number().int().min(0).max(365))
      .default([7, 3, 1]),

    completedAt: z.string().datetime({ offset: true }).optional(),

    cancelledAt: z.string().datetime({ offset: true }).optional(),

    completionNotes: z.string().trim().max(2000).optional(),

    sourceSystem: z.string().trim().max(100).optional(),

    externalReference: z.string().trim().max(160).optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((deadline, context) => {
    if (
      deadline.status === "COMPLETED" &&
      !deadline.completedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["completedAt"],
        message: "Completed deadlines require a completion timestamp.",
      });
    }

    if (
      deadline.status === "CANCELLED" &&
      !deadline.cancelledAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cancelledAt"],
        message: "Cancelled deadlines require a cancellation timestamp.",
      });
    }

    if (
      deadline.completedAt &&
      deadline.cancelledAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["status"],
        message:
          "A deadline cannot be both completed and cancelled.",
      });
    }

    if (
      deadline.updatedAt < deadline.createdAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message:
          "Updated timestamp cannot precede creation timestamp.",
      });
    }

    if (
      new Set(deadline.reminderLeadDays).size !==
      deadline.reminderLeadDays.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reminderLeadDays"],
        message: "Reminder lead days cannot contain duplicates.",
      });
    }
  });

export type Deadline = z.infer<typeof DeadlineSchema>;

export type DeadlineType = z.infer<
  typeof DeadlineTypeSchema
>;

export type DeadlineStatus = z.infer<
  typeof DeadlineStatusSchema
>;

export type DeadlinePriority = z.infer<
  typeof DeadlinePrioritySchema
>;

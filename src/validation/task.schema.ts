
import { z } from "zod";

export const TaskTypeSchema = z.enum([
  "RESIDENT_FOLLOW_UP",
  "DOCUMENT_REVIEW",
  "APPLICATION_REVIEW",
  "BENEFIT_RENEWAL",
  "AGENCY_COORDINATION",
  "REFERRAL_FOLLOW_UP",
  "APPOINTMENT_SCHEDULING",
  "CASE_REVIEW",
  "COMPLIANCE_REVIEW",
  "OTHER",
]);

export const TaskStatusSchema = z.enum([
  "OPEN",
  "IN_PROGRESS",
  "BLOCKED",
  "COMPLETED",
  "CANCELLED",
]);

export const TaskPrioritySchema = z.enum([
  "LOW",
  "NORMAL",
  "HIGH",
  "CRITICAL",
]);

export const TaskSchema = z
  .object({
    id: z.string().uuid(),

    title: z.string().trim().min(3).max(160),

    description: z.string().trim().max(3000).optional(),

    type: TaskTypeSchema,

    status: TaskStatusSchema.default("OPEN"),

    priority: TaskPrioritySchema.default("NORMAL"),

    residentId: z.string().uuid().optional(),

    householdId: z.string().uuid().optional(),

    caseId: z.string().uuid().optional(),

    benefitId: z.string().uuid().optional(),

    referralId: z.string().uuid().optional(),

    agencyId: z.string().uuid().optional(),

    assignedToUserId: z.string().uuid().optional(),

    assignedByUserId: z.string().uuid().optional(),

    dueAt: z.string().datetime({ offset: true }).optional(),

    startedAt: z.string().datetime({ offset: true }).optional(),

    completedAt: z.string().datetime({ offset: true }).optional(),

    cancelledAt: z.string().datetime({ offset: true }).optional(),

    blockedReason: z.string().trim().max(1000).optional(),

    completionNotes: z.string().trim().max(2000).optional(),

    requiresResidentContact: z.boolean().default(false),

    requiresSupervisorReview: z.boolean().default(false),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((task, context) => {
    if (
      task.status === "COMPLETED" &&
      !task.completedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["completedAt"],
        message: "Completed tasks require a completion timestamp.",
      });
    }

    if (
      task.status === "CANCELLED" &&
      !task.cancelledAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cancelledAt"],
        message: "Cancelled tasks require a cancellation timestamp.",
      });
    }

    if (
      task.status === "BLOCKED" &&
      !task.blockedReason
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["blockedReason"],
        message: "Blocked tasks require a reason.",
      });
    }

    if (
      task.status === "COMPLETED" &&
      task.cancelledAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cancelledAt"],
        message: "Completed tasks cannot have a cancellation timestamp.",
      });
    }

    if (task.updatedAt < task.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message: "Updated timestamp cannot precede creation timestamp.",
      });
    }

    if (
      task.completedAt &&
      task.startedAt &&
      task.completedAt < task.startedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["completedAt"],
        message: "Completion cannot precede task start.",
      });
    }
  });

export type Task = z.infer<typeof TaskSchema>;

export type TaskType = z.infer<typeof TaskTypeSchema>;

export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

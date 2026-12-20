
import { z } from "zod";

export const SupportPlanStatusSchema = z.enum([
  "DRAFT",
  "PENDING_APPROVAL",
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "CANCELLED",
]);

export const SupportPlanGoalStatusSchema = z.enum([
  "NOT_STARTED",
  "IN_PROGRESS",
  "AT_RISK",
  "ACHIEVED",
  "NOT_ACHIEVED",
  "DEFERRED",
]);

export const SupportPlanGoalSchema = z
  .object({
    id: z.string().uuid(),

    title: z.string().trim().min(3).max(160),

    description: z.string().trim().max(2000).optional(),

    relatedNeedId: z.string().uuid().optional(),

    targetDate: z.string().datetime({ offset: true }).optional(),

    status: SupportPlanGoalStatusSchema.default("NOT_STARTED"),

    completionNotes: z.string().trim().max(2000).optional(),

    completedAt: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .superRefine((goal, context) => {
    if (
      goal.status === "ACHIEVED" &&
      !goal.completedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["completedAt"],
        message: "Achieved goals require a completion timestamp.",
      });
    }
  });

export const ResidentSupportPlanSchema = z
  .object({
    id: z.string().uuid(),

    residentId: z.string().uuid(),

    householdId: z.string().uuid(),

    caseId: z.string().uuid().optional(),

    title: z.string().trim().min(3).max(160),

    description: z.string().trim().max(3000).optional(),

    status: SupportPlanStatusSchema.default("DRAFT"),

    goals: z.array(SupportPlanGoalSchema).min(1).max(100),

    relatedNeedIds: z.array(z.string().uuid()).default([]),

    relatedProgramIds: z.array(z.string().uuid()).default([]),

    relatedReferralIds: z.array(z.string().uuid()).default([]),

    relatedAppointmentIds: z.array(z.string().uuid()).default([]),

    assignedAgencyIds: z.array(z.string().uuid()).default([]),

    assignedWorkerIds: z.array(z.string().uuid()).default([]),

    createdByUserId: z.string().uuid(),

    approvedByUserId: z.string().uuid().optional(),

    approvedAt: z.string().datetime({ offset: true }).optional(),

    startDate: z.string().datetime({ offset: true }).optional(),

    targetCompletionDate: z.string().datetime({ offset: true }).optional(),

    completedAt: z.string().datetime({ offset: true }).optional(),

    reviewDueAt: z.string().datetime({ offset: true }).optional(),

    residentParticipationRecorded: z.boolean().default(false),

    residentConsentRecorded: z.boolean().default(false),

    progressNotes: z.string().trim().max(5000).optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((plan, context) => {
    if (
      plan.status === "PENDING_APPROVAL" &&
      !plan.residentConsentRecorded
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["residentConsentRecorded"],
        message:
          "Resident consent must be recorded before approval is requested.",
      });
    }

    if (
      plan.status === "ACTIVE" &&
      (!plan.approvedByUserId || !plan.approvedAt)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["approvedAt"],
        message: "Active plans require recorded approval.",
      });
    }

    if (
      plan.status === "COMPLETED" &&
      !plan.completedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["completedAt"],
        message: "Completed plans require a completion timestamp.",
      });
    }

    if (
      plan.startDate &&
      plan.targetCompletionDate &&
      new Date(plan.targetCompletionDate).getTime() <
        new Date(plan.startDate).getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetCompletionDate"],
        message:
          "Target completion cannot precede the plan start date.",
      });
    }

    if (
      new Set(plan.goals.map((goal) => goal.id)).size !==
      plan.goals.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["goals"],
        message: "Goal IDs must be unique within the support plan.",
      });
    }

    if (
      new Set(plan.relatedNeedIds).size !==
      plan.relatedNeedIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["relatedNeedIds"],
        message: "Related need IDs cannot contain duplicates.",
      });
    }

    if (plan.updatedAt < plan.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message: "Updated timestamp cannot precede creation timestamp.",
      });
    }
  });

export type ResidentSupportPlan = z.infer<
  typeof ResidentSupportPlanSchema
>;

export type SupportPlanGoal = z.infer<
  typeof SupportPlanGoalSchema
>;

export type SupportPlanStatus = z.infer<
  typeof SupportPlanStatusSchema
>;

export type SupportPlanGoalStatus = z.infer<
  typeof SupportPlanGoalStatusSchema
>;


import { z } from "zod";

export const HouseholdNeedCategorySchema = z.enum([
  "FOOD_SECURITY",
  "HOUSING_STABILITY",
  "UTILITY_ASSISTANCE",
  "HEALTHCARE_ACCESS",
  "EMPLOYMENT",
  "CHILDCARE",
  "TRANSPORTATION",
  "EDUCATION",
  "FINANCIAL_STABILITY",
  "FAMILY_SUPPORT",
  "MENTAL_WELLBEING",
  "DISABILITY_SUPPORT",
  "ELDER_SUPPORT",
  "LEGAL_ASSISTANCE",
  "PERSONAL_SAFETY",
  "OTHER",
]);

export const HouseholdNeedPrioritySchema = z.enum([
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
  "CRITICAL",
]);

export const HouseholdNeedStatusSchema = z.enum([
  "IDENTIFIED",
  "ASSESSMENT_REQUIRED",
  "RESOURCE_SEARCH",
  "REFERRED",
  "IN_PROGRESS",
  "PARTIALLY_ADDRESSED",
  "RESOLVED",
  "DECLINED",
  "UNABLE_TO_SERVE",
  "CLOSED",
]);

export const HouseholdNeedSchema = z
  .object({
    id: z.string().uuid(),

    householdId: z.string().uuid(),

    residentId: z.string().uuid().optional(),

    caseId: z.string().uuid().optional(),

    category: HouseholdNeedCategorySchema,

    title: z.string().trim().min(3).max(160),

    description: z.string().trim().max(3000).optional(),

    priority: HouseholdNeedPrioritySchema.default("NORMAL"),

    status: HouseholdNeedStatusSchema.default("IDENTIFIED"),

    identifiedByUserId: z.string().uuid().optional(),

    assignedAgencyId: z.string().uuid().optional(),

    assignedWorkerId: z.string().uuid().optional(),

    relatedProgramIds: z.array(z.string().uuid()).default([]),

    relatedReferralIds: z.array(z.string().uuid()).default([]),

    assessmentRequired: z.boolean().default(false),

    residentConsentRecorded: z.boolean().default(false),

    followUpRequired: z.boolean().default(false),

    followUpDueAt: z.string().datetime({ offset: true }).optional(),

    identifiedAt: z.string().datetime({ offset: true }),

    addressedAt: z.string().datetime({ offset: true }).optional(),

    resolvedAt: z.string().datetime({ offset: true }).optional(),

    resolutionNotes: z.string().trim().max(3000).optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((need, context) => {
    if (
      need.status === "RESOLVED" &&
      !need.resolvedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["resolvedAt"],
        message: "Resolved needs require a resolution timestamp.",
      });
    }

    if (
      need.status === "PARTIALLY_ADDRESSED" &&
      !need.addressedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["addressedAt"],
        message: "Partially addressed needs require an addressed timestamp.",
      });
    }

    if (
      need.followUpRequired &&
      !need.followUpDueAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["followUpDueAt"],
        message: "Required follow-up needs a due date.",
      });
    }

    if (
      need.status === "RESOLVED" &&
      !need.resolutionNotes
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["resolutionNotes"],
        message: "Resolved needs require resolution notes.",
      });
    }

    if (
      new Set(need.relatedProgramIds).size !==
      need.relatedProgramIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["relatedProgramIds"],
        message: "Related program IDs cannot contain duplicates.",
      });
    }

    if (
      new Set(need.relatedReferralIds).size !==
      need.relatedReferralIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["relatedReferralIds"],
        message: "Related referral IDs cannot contain duplicates.",
      });
    }

    if (need.updatedAt < need.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message: "Updated timestamp cannot precede creation timestamp.",
      });
    }
  });

export type HouseholdNeed = z.infer<
  typeof HouseholdNeedSchema
>;

export type HouseholdNeedCategory = z.infer<
  typeof HouseholdNeedCategorySchema
>;

export type HouseholdNeedPriority = z.infer<
  typeof HouseholdNeedPrioritySchema
>;

export type HouseholdNeedStatus = z.infer<
  typeof HouseholdNeedStatusSchema
>;

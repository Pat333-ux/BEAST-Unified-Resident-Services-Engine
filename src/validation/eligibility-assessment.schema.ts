
import { z } from "zod";

export const AssessmentStatusSchema = z.enum([
  "DRAFT",
  "IN_PROGRESS",
  "PENDING_DOCUMENTS",
  "READY_FOR_REVIEW",
  "REFERRED_TO_AGENCY",
  "COMPLETED",
  "CANCELLED",
]);

export const AssessmentResultSchema = z.enum([
  "POTENTIALLY_ELIGIBLE",
  "POTENTIALLY_INELIGIBLE",
  "ADDITIONAL_INFORMATION_REQUIRED",
  "AGENCY_REVIEW_REQUIRED",
  "UNDETERMINED",
]);

export const AssessmentCriterionSchema = z
  .object({
    id: z.string().uuid(),

    name: z.string().trim().min(2).max(160),

    description: z.string().trim().max(1000).optional(),

    category: z.enum([
      "RESIDENCY",
      "HOUSEHOLD_SIZE",
      "INCOME",
      "AGE",
      "DISABILITY",
      "EMPLOYMENT",
      "DOCUMENTATION",
      "OTHER",
    ]),

    residentResponse: z.string().trim().max(1000).optional(),

    requirementSummary: z.string().trim().max(1000).optional(),

    result: AssessmentResultSchema,

    evidenceDocumentIds: z.array(z.string().uuid()).default([]),

    reviewerNotes: z.string().trim().max(2000).optional(),
  })
  .strict();

export const EligibilityAssessmentSchema = z
  .object({
    id: z.string().uuid(),

    residentId: z.string().uuid(),

    householdId: z.string().uuid(),

    caseId: z.string().uuid().optional(),

    programId: z.string().uuid(),

    administeringAgencyId: z.string().uuid().optional(),

    status: AssessmentStatusSchema.default("DRAFT"),

    result: AssessmentResultSchema.default("UNDETERMINED"),

    criteria: z.array(AssessmentCriterionSchema).default([]),

    householdSize: z.number().int().positive().optional(),

    monthlyHouseholdIncome: z.number().min(0).optional(),

    incomeCurrency: z.string().length(3).default("USD"),

    residencyRegion: z.string().trim().max(160).optional(),

    requiredDocumentIds: z.array(z.string().uuid()).default([]),

    submittedDocumentIds: z.array(z.string().uuid()).default([]),

    missingInformation: z.array(
      z.string().trim().min(1).max(500)
    ).default([]),

    assessmentNotes: z.string().trim().max(5000).optional(),

    assessedByUserId: z.string().uuid().optional(),

    reviewedByUserId: z.string().uuid().optional(),

    reviewedAt: z.string().datetime({ offset: true }).optional(),

    referredToAgencyAt: z.string().datetime({ offset: true }).optional(),

    completedAt: z.string().datetime({ offset: true }).optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((assessment, context) => {
    if (
      assessment.status === "COMPLETED" &&
      !assessment.completedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["completedAt"],
        message:
          "Completed assessments require a completion timestamp.",
      });
    }

    if (
      assessment.status === "REFERRED_TO_AGENCY" &&
      !assessment.referredToAgencyAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["referredToAgencyAt"],
        message:
          "Agency referrals require a referral timestamp.",
      });
    }

    if (
      assessment.reviewedAt &&
      !assessment.reviewedByUserId
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reviewedByUserId"],
        message:
          "A review timestamp requires a reviewer identifier.",
      });
    }

    if (
      assessment.householdSize !== undefined &&
      assessment.householdSize < 1
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdSize"],
        message: "Household size must be at least one.",
      });
    }

    if (
      new Set(assessment.requiredDocumentIds).size !==
      assessment.requiredDocumentIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["requiredDocumentIds"],
        message:
          "Required document IDs cannot contain duplicates.",
      });
    }

    if (
      new Set(assessment.submittedDocumentIds).size !==
      assessment.submittedDocumentIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["submittedDocumentIds"],
        message:
          "Submitted document IDs cannot contain duplicates.",
      });
    }

    if (assessment.updatedAt < assessment.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message:
          "Updated timestamp cannot precede creation timestamp.",
      });
    }
  });

export type EligibilityAssessment = z.infer<
  typeof EligibilityAssessmentSchema
>;

export type AssessmentCriterion = z.infer<
  typeof AssessmentCriterionSchema
>;

export type AssessmentStatus = z.infer<
  typeof AssessmentStatusSchema
>;

export type AssessmentResult = z.infer<
  typeof AssessmentResultSchema
>;

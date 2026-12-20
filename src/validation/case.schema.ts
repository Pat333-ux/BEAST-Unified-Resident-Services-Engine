
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Unified Case Validation Schema
 *
 * Connects resident households, benefits,
 * referrals, and service coordination into
 * one traceable case-management structure.
 *
 * This schema does not determine eligibility
 * or make agency decisions.
 */

export const CaseStatusSchema = z.enum([
  "NEW",
  "INTAKE",
  "UNDER_REVIEW",
  "ACTION_REQUIRED",
  "REFERRED",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
  "REOPENED",
]);

export const CasePrioritySchema = z.enum([
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
]);

export const CaseTypeSchema = z.enum([
  "BENEFITS_COORDINATION",
  "HOUSING_SUPPORT",
  "HEALTHCARE_ACCESS",
  "FAMILY_SUPPORT",
  "EMPLOYMENT_SUPPORT",
  "UTILITY_ASSISTANCE",
  "MULTI_SERVICE",
  "OTHER",
]);

export const CaseSchema = z.object({

  caseId: z.string().uuid(),

  residentId: z.string().uuid(),

  householdId: z.string().uuid().optional(),

  caseNumber: z.string().min(5).max(50),

  caseType: CaseTypeSchema,

  status: CaseStatusSchema.default("NEW"),

  priority: CasePrioritySchema.default("NORMAL"),

  assignedAgencyId: z.string().uuid().optional(),

  assignedWorkerId: z.string().uuid().optional(),

  relatedBenefitIds: z.array(
    z.string().uuid()
  ).default([]),

  relatedReferralIds: z.array(
    z.string().uuid()
  ).default([]),

  relatedServiceIds: z.array(
    z.string().uuid()
  ).default([]),

  intakeCompleted: z.boolean().default(false),

  residentActionRequired: z.boolean().default(false),

  nextActionDescription: z.string().max(1000).optional(),

  nextActionDueDate: z.coerce.date().optional(),

  openedAt: z.coerce.date(),

  lastReviewedAt: z.coerce.date().optional(),

  resolvedAt: z.coerce.date().optional(),

  closedAt: z.coerce.date().optional(),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),

}).superRefine((caseRecord, context) => {

  if (
    caseRecord.residentActionRequired &&
    !caseRecord.nextActionDescription
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["nextActionDescription"],
      message: "Required resident action must include a description.",
    });
  }

  if (
    caseRecord.status === "RESOLVED" &&
    !caseRecord.resolvedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["resolvedAt"],
      message: "Resolved cases require a resolution timestamp.",
    });
  }

  if (
    caseRecord.status === "CLOSED" &&
    !caseRecord.closedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["closedAt"],
      message: "Closed cases require a closure timestamp.",
    });
  }

  if (
    caseRecord.resolvedAt &&
    caseRecord.resolvedAt < caseRecord.openedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["resolvedAt"],
      message: "Resolution cannot precede case opening.",
    });
  }

  if (
    caseRecord.closedAt &&
    caseRecord.closedAt < caseRecord.openedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["closedAt"],
      message: "Closure cannot precede case opening.",
    });
  }

  if (caseRecord.updatedAt < caseRecord.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }

});

export type CaseInput = z.input<typeof CaseSchema>;

export type CaseRecord = z.infer<typeof CaseSchema>;

export type CaseStatus = z.infer<typeof CaseStatusSchema>;

export type CasePriority = z.infer<typeof CasePrioritySchema>;

export type CaseType = z.infer<typeof CaseTypeSchema>;

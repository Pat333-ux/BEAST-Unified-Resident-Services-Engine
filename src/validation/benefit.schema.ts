
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Benefit Validation Schema
 *
 * Standardizes benefit-program records across
 * participating public-service programs.
 *
 * This schema validates records only.
 * It does not determine legal eligibility.
 */

export const BenefitProgramSchema = z.enum([
  "SNAP",
  "MEDICAID",
  "LIHEAP",
  "TANF",
  "CHIP",
  "HOUSING_ASSISTANCE",
  "WIC",
  "UNEMPLOYMENT",
  "OTHER",
]);

export const BenefitStatusSchema = z.enum([
  "DRAFT",
  "SUBMITTED",
  "PENDING",
  "APPROVED",
  "DENIED",
  "SUSPENDED",
  "CLOSED",
  "WITHDRAWN",
]);

export const BenefitSchema = z.object({
  benefitId: z.string().uuid(),

  householdId: z.string().uuid(),

  residentId: z.string().uuid(),

  program: BenefitProgramSchema,

  programName: z.string().min(2).max(150),

  administeringAgency: z.string().min(2).max(150).optional(),

  status: BenefitStatusSchema.default("DRAFT"),

  applicationReference: z.string().min(1).max(100).optional(),

  submissionDate: z.coerce.date().optional(),

  decisionDate: z.coerce.date().optional(),

  effectiveDate: z.coerce.date().optional(),

  expirationDate: z.coerce.date().optional(),

  renewalRequired: z.boolean().default(false),

  monthlyBenefitAmount: z.number().nonnegative().optional(),

  currency: z.string().length(3).default("USD"),

  lastVerifiedAt: z.coerce.date().optional(),

  verificationSource: z.enum([
    "AUTHORIZED_AGENCY",
    "RESIDENT_PROVIDED",
    "AUTHORIZED_PARTNER",
    "SYSTEM_IMPORTED",
    "UNVERIFIED",
  ]).default("UNVERIFIED"),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),
}).superRefine((benefit, context) => {

  if (
    benefit.decisionDate &&
    benefit.submissionDate &&
    benefit.decisionDate < benefit.submissionDate
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["decisionDate"],
      message: "Decision date cannot precede submission date.",
    });
  }

  if (
    benefit.expirationDate &&
    benefit.effectiveDate &&
    benefit.expirationDate < benefit.effectiveDate
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["expirationDate"],
      message: "Expiration date cannot precede effective date.",
    });
  }

  if (
    benefit.status === "APPROVED" &&
    !benefit.decisionDate
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["decisionDate"],
      message: "Approved records require a decision date.",
    });
  }

  if (
    benefit.status === "APPROVED" &&
    !benefit.effectiveDate
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["effectiveDate"],
      message: "Approved records require an effective date.",
    });
  }

  if (benefit.updatedAt < benefit.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }

});

export type BenefitInput = z.input<typeof BenefitSchema>;

export type BenefitRecord = z.infer<typeof BenefitSchema>;

export type BenefitProgram = z.infer<
  typeof BenefitProgramSchema
>;

export type BenefitStatus = z.infer<
  typeof BenefitStatusSchema
>;

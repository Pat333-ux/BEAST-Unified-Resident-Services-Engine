
import { z } from "zod";

export const ProgramCategorySchema = z.enum([
  "FAMILY_PRESERVATION",
  "FOOD_ASSISTANCE",
  "HOUSING",
  "HEALTHCARE",
  "EMPLOYMENT",
  "EDUCATION",
  "CHILDCARE",
  "TRANSPORTATION",
  "UTILITY_ASSISTANCE",
  "FINANCIAL_SUPPORT",
  "MENTAL_WELLBEING",
  "COMMUNITY_SUPPORT",
  "OTHER",
]);

export const ProgramStatusSchema = z.enum([
  "DRAFT",
  "ACTIVE",
  "PAUSED",
  "CLOSED",
  "ARCHIVED",
]);

export const ProgramEligibilitySchema = z.enum([
  "OPEN_TO_ALL",
  "RESIDENCY_BASED",
  "INCOME_BASED",
  "AGE_BASED",
  "HOUSEHOLD_BASED",
  "AGENCY_DETERMINED",
  "CUSTOM_REVIEW",
]);

export const ProgramSchema = z
  .object({
    id: z.string().uuid(),

    name: z.string().trim().min(3).max(160),

    slug: z
      .string()
      .trim()
      .min(3)
      .max(100)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Program slug must use lowercase letters, numbers, and hyphens."
      ),

    description: z.string().trim().min(10).max(5000),

    category: ProgramCategorySchema,

    status: ProgramStatusSchema.default("DRAFT"),

    eligibilityType: ProgramEligibilitySchema,

    eligibilityDescription: z.string().trim().max(3000).optional(),

    administeringAgencyId: z.string().uuid().optional(),

    partnerAgencyIds: z.array(z.string().uuid()).default([]),

    serviceIds: z.array(z.string().uuid()).default([]),

    supportedRegions: z.array(
      z.string().trim().min(2).max(100)
    ).default([]),

    applicationRequired: z.boolean().default(false),

    referralRequired: z.boolean().default(false),

    documentationRequired: z.boolean().default(false),

    householdBased: z.boolean().default(false),

    familyPreservationFocused: z.boolean().default(false),

    startDate: z.string().datetime({ offset: true }).optional(),

    endDate: z.string().datetime({ offset: true }).optional(),

    capacity: z.number().int().min(0).optional(),

    enrollmentCount: z.number().int().min(0).default(0),

    contactEmail: z.string().email().optional(),

    contactPhone: z.string().trim().max(30).optional(),

    publicInformationUrl: z.string().url().optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((program, context) => {
    if (
      program.startDate &&
      program.endDate &&
      new Date(program.endDate).getTime() <
        new Date(program.startDate).getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Program end date cannot precede its start date.",
      });
    }

    if (
      program.capacity !== undefined &&
      program.enrollmentCount > program.capacity
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["enrollmentCount"],
        message: "Enrollment cannot exceed program capacity.",
      });
    }

    if (
      new Set(program.partnerAgencyIds).size !==
      program.partnerAgencyIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["partnerAgencyIds"],
        message: "Partner agency IDs cannot contain duplicates.",
      });
    }

    if (
      new Set(program.serviceIds).size !==
      program.serviceIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["serviceIds"],
        message: "Service IDs cannot contain duplicates.",
      });
    }

    if (program.updatedAt < program.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message: "Updated timestamp cannot precede creation timestamp.",
      });
    }

    if (
      program.status === "ACTIVE" &&
      !program.startDate
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startDate"],
        message: "Active programs require a start date.",
      });
    }
  });

export type Program = z.infer<typeof ProgramSchema>;

export type ProgramCategory = z.infer<
  typeof ProgramCategorySchema
>;

export type ProgramStatus = z.infer<
  typeof ProgramStatusSchema
>;

export type ProgramEligibility = z.infer<
  typeof ProgramEligibilitySchema
>;

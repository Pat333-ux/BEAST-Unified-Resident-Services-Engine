
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Agency Validation Schema
 *
 * Standardizes participating government agencies,
 * nonprofit organizations, healthcare providers,
 * and community service organizations.
 *
 * Registration does not imply government endorsement
 * or authorization to access protected resident data.
 */

export const AgencyTypeSchema = z.enum([
  "GOVERNMENT",
  "NONPROFIT",
  "HEALTHCARE_PROVIDER",
  "COMMUNITY_ORGANIZATION",
  "HOUSING_PROVIDER",
  "EMPLOYMENT_PROVIDER",
  "UTILITY_PROVIDER",
  "EDUCATIONAL_INSTITUTION",
  "OTHER",
]);

export const AgencyStatusSchema = z.enum([
  "PENDING_REVIEW",
  "ACTIVE",
  "INACTIVE",
  "SUSPENDED",
  "REJECTED",
]);

export const AgencySchema = z.object({
  agencyId: z.string().uuid(),

  organizationName: z.string().min(2).max(200),

  organizationType: AgencyTypeSchema,

  description: z.string().max(1000).optional(),

  registrationNumber: z.string().max(100).optional(),

  website: z.string().url().optional(),

  contactEmail: z.string().email().optional(),

  contactPhone: z.string().max(30).optional(),

  address: z.object({
    street: z.string().max(200).optional(),
    city: z.string().min(1).max(100),
    state: z.string().length(2),
    postalCode: z.string().max(15),
    country: z.string().length(2).default("US"),
  }),

  serviceCategories: z.array(
    z.string().min(2).max(100)
  ).min(1),

  serviceRegions: z.array(
    z.string().min(2).max(100)
  ).min(1),

  status: AgencyStatusSchema.default("PENDING_REVIEW"),

  verifiedAt: z.coerce.date().optional(),

  verifiedBy: z.string().uuid().optional(),

  acceptsReferrals: z.boolean().default(false),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),
}).superRefine((agency, context) => {

  if (
    agency.status === "ACTIVE" &&
    (!agency.verifiedAt || !agency.verifiedBy)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["status"],
      message: "Active agencies require documented verification.",
    });
  }

  if (
    agency.status !== "ACTIVE" &&
    agency.acceptsReferrals
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["acceptsReferrals"],
      message: "Only active agencies may accept referrals.",
    });
  }

  if (agency.updatedAt < agency.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }
});

export type AgencyInput = z.input<typeof AgencySchema>;

export type AgencyRecord = z.infer<typeof AgencySchema>;

export type AgencyType = z.infer<typeof AgencyTypeSchema>;

export type AgencyStatus = z.infer<typeof AgencyStatusSchema>;

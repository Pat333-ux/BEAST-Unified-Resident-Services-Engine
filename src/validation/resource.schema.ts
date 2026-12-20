
import { z } from "zod";

export const ResourceCategorySchema = z.enum([
  "FOOD",
  "HOUSING",
  "SHELTER",
  "UTILITY_ASSISTANCE",
  "HEALTHCARE",
  "MENTAL_WELLBEING",
  "CHILDCARE",
  "TRANSPORTATION",
  "EMPLOYMENT",
  "EDUCATION",
  "FINANCIAL_ASSISTANCE",
  "FAMILY_SUPPORT",
  "LEGAL_ASSISTANCE",
  "DISABILITY_SERVICES",
  "ELDER_SERVICES",
  "CLOTHING",
  "OTHER",
]);

export const ResourceStatusSchema = z.enum([
  "PENDING_VERIFICATION",
  "ACTIVE",
  "TEMPORARILY_UNAVAILABLE",
  "INACTIVE",
  "ARCHIVED",
]);

export const ResourceAvailabilitySchema = z.enum([
  "OPEN",
  "LIMITED",
  "WAITLIST",
  "CLOSED",
  "CONTACT_PROVIDER",
]);

export const ResourceSchema = z
  .object({
    id: z.string().uuid(),

    name: z.string().trim().min(2).max(160),

    description: z.string().trim().min(10).max(4000),

    category: ResourceCategorySchema,

    status: ResourceStatusSchema.default("PENDING_VERIFICATION"),

    availability: ResourceAvailabilitySchema.default("CONTACT_PROVIDER"),

    providerAgencyId: z.string().uuid().optional(),

    administeringProgramId: z.string().uuid().optional(),

    serviceId: z.string().uuid().optional(),

    supportedRegions: z.array(
      z.string().trim().min(2).max(100)
    ).default([]),

    eligibilitySummary: z.string().trim().max(2000).optional(),

    referralRequired: z.boolean().default(false),

    applicationRequired: z.boolean().default(false),

    residentConsentRequired: z.boolean().default(true),

    contactName: z.string().trim().max(160).optional(),

    contactEmail: z.string().email().optional(),

    contactPhone: z.string().trim().max(30).optional(),

    websiteUrl: z.string().url().optional(),

    addressLine1: z.string().trim().max(200).optional(),

    addressLine2: z.string().trim().max(200).optional(),

    city: z.string().trim().max(100).optional(),

    state: z.string().trim().length(2).optional(),

    postalCode: z.string().trim().max(20).optional(),

    country: z.string().trim().length(2).default("US"),

    lastVerifiedAt: z.string().datetime({ offset: true }).optional(),

    verifiedByUserId: z.string().uuid().optional(),

    nextVerificationDueAt: z.string().datetime({ offset: true }).optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((resource, context) => {
    if (
      resource.status === "ACTIVE" &&
      (!resource.lastVerifiedAt || !resource.verifiedByUserId)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lastVerifiedAt"],
        message:
          "Active resources require a verification timestamp and verifier.",
      });
    }

    if (
      resource.nextVerificationDueAt &&
      resource.lastVerifiedAt &&
      new Date(resource.nextVerificationDueAt).getTime() <
        new Date(resource.lastVerifiedAt).getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nextVerificationDueAt"],
        message:
          "Next verification date cannot precede the last verification date.",
      });
    }

    if (
      resource.status === "ACTIVE" &&
      resource.availability === "CLOSED"
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["availability"],
        message:
          "An active resource cannot be marked as closed.",
      });
    }

    if (resource.updatedAt < resource.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message:
          "Updated timestamp cannot precede creation timestamp.",
      });
    }
  });

export type Resource = z.infer<typeof ResourceSchema>;

export type ResourceCategory = z.infer<
  typeof ResourceCategorySchema
>;

export type ResourceStatus = z.infer<
  typeof ResourceStatusSchema
>;

export type ResourceAvailability = z.infer<
  typeof ResourceAvailabilitySchema
>;

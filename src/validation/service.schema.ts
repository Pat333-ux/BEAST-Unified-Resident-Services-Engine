
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Service Validation Schema
 *
 * Establishes a standardized service catalog
 * for participating agencies and organizations.
 *
 * This schema describes available services.
 * It does not guarantee service availability.
 */

export const ServiceCategorySchema = z.enum([
  "HOUSING",
  "HEALTHCARE",
  "FOOD_ASSISTANCE",
  "EMPLOYMENT",
  "UTILITY_ASSISTANCE",
  "TRANSPORTATION",
  "CHILDCARE",
  "EDUCATION",
  "LEGAL_AID",
  "MENTAL_WELLNESS",
  "FINANCIAL_ASSISTANCE",
  "OTHER",
]);

export const ServiceStatusSchema = z.enum([
  "DRAFT",
  "ACTIVE",
  "PAUSED",
  "FULL",
  "INACTIVE",
  "RETIRED",
]);

export const ServiceSchema = z.object({

  serviceId: z.string().uuid(),

  agencyId: z.string().uuid(),

  serviceName: z.string().min(2).max(200),

  description: z.string().min(10).max(2000),

  category: ServiceCategorySchema,

  status: ServiceStatusSchema.default("DRAFT"),

  eligibilityDescription: z.string().max(1000).optional(),

  serviceRegions: z.array(
    z.string().min(2).max(100)
  ).min(1),

  applicationRequired: z.boolean().default(false),

  referralRequired: z.boolean().default(false),

  appointmentRequired: z.boolean().default(false),

  contactEmail: z.string().email().optional(),

  contactPhone: z.string().max(30).optional(),

  website: z.string().url().optional(),

  capacityLimit: z.number().int().positive().optional(),

  currentEnrollment: z.number().int().nonnegative().default(0),

  startDate: z.coerce.date().optional(),

  endDate: z.coerce.date().optional(),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),

}).superRefine((service, context) => {

  if (
    service.capacityLimit !== undefined &&
    service.currentEnrollment > service.capacityLimit
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["currentEnrollment"],
      message: "Enrollment cannot exceed service capacity.",
    });
  }

  if (
    service.startDate &&
    service.endDate &&
    service.endDate < service.startDate
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endDate"],
      message: "Service end date cannot precede start date.",
    });
  }

  if (
    service.status === "ACTIVE" &&
    service.startDate &&
    service.startDate > service.createdAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["status"],
      message: "A service cannot be active before its start date.",
    });
  }

  if (service.updatedAt < service.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }

});

export type ServiceInput = z.input<typeof ServiceSchema>;

export type ServiceRecord = z.infer<typeof ServiceSchema>;

export type ServiceCategory = z.infer<
  typeof ServiceCategorySchema
>;

export type ServiceStatus = z.infer<
  typeof ServiceStatusSchema
>;

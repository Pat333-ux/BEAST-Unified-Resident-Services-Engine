
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Referral Validation Schema
 *
 * Standardizes resident referrals between
 * participating agencies, service providers,
 * and community organizations.
 *
 * This schema tracks referrals. It does not
 * guarantee service availability or acceptance.
 */

export const ReferralCategorySchema = z.enum([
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
  "OTHER",
]);

export const ReferralStatusSchema = z.enum([
  "DRAFT",
  "PENDING_CONSENT",
  "READY",
  "SENT",
  "ACKNOWLEDGED",
  "ACCEPTED",
  "DECLINED",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
]);

export const ReferralSchema = z.object({
  referralId: z.string().uuid(),

  residentId: z.string().uuid(),

  householdId: z.string().uuid().optional(),

  originatingAgencyId: z.string().uuid(),

  receivingOrganizationId: z.string().uuid(),

  category: ReferralCategorySchema,

  serviceName: z.string().min(2).max(150),

  status: ReferralStatusSchema.default("DRAFT"),

  referralReason: z.string().min(5).max(1000),

  priority: z.enum([
    "LOW",
    "NORMAL",
    "HIGH",
    "URGENT",
  ]).default("NORMAL"),

  consentStatus: z.enum([
    "NOT_REQUESTED",
    "PENDING",
    "GRANTED",
    "DENIED",
    "REVOKED",
  ]).default("NOT_REQUESTED"),

  consentRecordedAt: z.coerce.date().optional(),

  consentExpiresAt: z.coerce.date().optional(),

  sentAt: z.coerce.date().optional(),

  acknowledgedAt: z.coerce.date().optional(),

  completedAt: z.coerce.date().optional(),

  followUpRequired: z.boolean().default(false),

  followUpDate: z.coerce.date().optional(),

  outcomeNotes: z.string().max(1000).optional(),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),
}).superRefine((referral, context) => {

  if (
    referral.originatingAgencyId ===
    referral.receivingOrganizationId
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["receivingOrganizationId"],
      message: "Originating and receiving organizations must differ.",
    });
  }

  if (
    referral.consentStatus === "GRANTED" &&
    !referral.consentRecordedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["consentRecordedAt"],
      message: "Granted consent requires a recorded timestamp.",
    });
  }

  if (
    referral.consentExpiresAt &&
    referral.consentRecordedAt &&
    referral.consentExpiresAt < referral.consentRecordedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["consentExpiresAt"],
      message: "Consent expiration cannot precede consent recording.",
    });
  }

  if (
    ["READY", "SENT", "ACKNOWLEDGED", "ACCEPTED",
      "COMPLETED"].includes(referral.status) &&
    referral.consentStatus !== "GRANTED"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["consentStatus"],
      message: "Referral progression requires documented consent.",
    });
  }

  if (
    referral.status === "SENT" &&
    !referral.sentAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["sentAt"],
      message: "Sent referrals require a sent timestamp.",
    });
  }

  if (
    referral.status === "COMPLETED" &&
    !referral.completedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["completedAt"],
      message: "Completed referrals require a completion timestamp.",
    });
  }

  if (
    referral.followUpRequired &&
    !referral.followUpDate
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["followUpDate"],
      message: "Follow-up date is required when follow-up is enabled.",
    });
  }

  if (referral.updatedAt < referral.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }
});

export type ReferralInput = z.input<typeof ReferralSchema>;

export type ReferralRecord = z.infer<typeof ReferralSchema>;

export type ReferralCategory = z.infer<
  typeof ReferralCategorySchema
>;

export type ReferralStatus = z.infer<
  typeof ReferralStatusSchema
>;

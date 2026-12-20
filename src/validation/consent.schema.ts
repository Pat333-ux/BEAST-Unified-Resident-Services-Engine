
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Resident Consent Validation Schema
 *
 * Establishes structured consent records for
 * authorized information sharing between
 * participating organizations.
 *
 * Consent must be voluntary, specific, informed,
 * and revocable.
 */

export const ConsentPurposeSchema = z.enum([
  "BENEFIT_COORDINATION",
  "SERVICE_REFERRAL",
  "HOUSEHOLD_COORDINATION",
  "AGENCY_COMMUNICATION",
  "CASE_STATUS_SHARING",
  "DOCUMENT_VERIFICATION",
  "OTHER",
]);

export const ConsentStatusSchema = z.enum([
  "PENDING",
  "GRANTED",
  "DENIED",
  "REVOKED",
  "EXPIRED",
]);

export const ConsentSchema = z.object({

  consentId: z.string().uuid(),

  residentId: z.string().uuid(),

  householdId: z.string().uuid().optional(),

  grantingOrganizationId: z.string().uuid(),

  receivingOrganizationId: z.string().uuid(),

  purpose: ConsentPurposeSchema,

  specificPurpose: z.string().min(10).max(1000),

  informationCategories: z.array(
    z.enum([
      "IDENTITY",
      "CONTACT_INFORMATION",
      "HOUSEHOLD_COMPOSITION",
      "BENEFIT_STATUS",
      "REFERRAL_STATUS",
      "SERVICE_HISTORY",
      "DOCUMENT_METADATA",
      "OTHER",
    ])
  ).min(1),

  status: ConsentStatusSchema.default("PENDING"),

  grantedAt: z.coerce.date().optional(),

  expiresAt: z.coerce.date().optional(),

  revokedAt: z.coerce.date().optional(),

  consentMethod: z.enum([
    "DIGITAL_SIGNATURE",
    "PAPER_SIGNATURE",
    "VERIFIED_IN_PERSON",
    "AUTHORIZED_REPRESENTATIVE",
  ]).optional(),

  consentDocumentReference: z.string().max(200).optional(),

  representativeId: z.string().uuid().optional(),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),

}).superRefine((consent, context) => {

  if (
    consent.grantingOrganizationId ===
    consent.receivingOrganizationId
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["receivingOrganizationId"],
      message: "Granting and receiving organizations must differ.",
    });
  }

  if (
    consent.status === "GRANTED" &&
    (!consent.grantedAt || !consent.consentMethod)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["grantedAt"],
      message: "Granted consent requires a timestamp and consent method.",
    });
  }

  if (
    consent.expiresAt &&
    consent.grantedAt &&
    consent.expiresAt <= consent.grantedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["expiresAt"],
      message: "Consent expiration must follow the grant date.",
    });
  }

  if (
    consent.status === "REVOKED" &&
    !consent.revokedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["revokedAt"],
      message: "Revoked consent requires a revocation timestamp.",
    });
  }

  if (
    consent.revokedAt &&
    consent.grantedAt &&
    consent.revokedAt < consent.grantedAt
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["revokedAt"],
      message: "Revocation cannot precede the original grant.",
    });
  }

  if (consent.updatedAt < consent.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }

});

export type ConsentInput = z.input<typeof ConsentSchema>;

export type ConsentRecord = z.infer<typeof ConsentSchema>;

export type ConsentStatus = z.infer<typeof ConsentStatusSchema>;

export type ConsentPurpose = z.infer<typeof ConsentPurposeSchema>;


import { z } from "zod";

export const ConsentRecordStatusSchema = z.enum([
  "PENDING",
  "GRANTED",
  "DENIED",
  "REVOKED",
  "EXPIRED",
]);

export const ConsentMethodSchema = z.enum([
  "ELECTRONIC_SIGNATURE",
  "WRITTEN_SIGNATURE",
  "IN_PERSON",
  "VERBAL",
  "AUTHORIZED_REPRESENTATIVE",
]);

export const ConsentInformationCategorySchema = z.enum([
  "IDENTITY_INFORMATION",
  "HOUSEHOLD_INFORMATION",
  "CONTACT_INFORMATION",
  "INCOME_INFORMATION",
  "BENEFIT_INFORMATION",
  "HOUSING_INFORMATION",
  "EMPLOYMENT_INFORMATION",
  "DOCUMENTATION",
  "REFERRAL_INFORMATION",
  "CASE_STATUS",
  "OTHER",
]);

export const ConsentRecordSchema = z
  .object({
    id: z.string().uuid(),

    residentId: z.string().uuid(),

    householdId: z.string().uuid().optional(),

    caseId: z.string().uuid().optional(),

    purpose: z.string().trim().min(5).max(1000),

    status: ConsentRecordStatusSchema.default("PENDING"),

    method: ConsentMethodSchema,

    informationCategories: z
      .array(ConsentInformationCategorySchema)
      .min(1),

    authorizedAgencyIds: z.array(z.string().uuid()).default([]),

    authorizedUserIds: z.array(z.string().uuid()).default([]),

    grantedAt: z.string().datetime({ offset: true }).optional(),

    deniedAt: z.string().datetime({ offset: true }).optional(),

    revokedAt: z.string().datetime({ offset: true }).optional(),

    expiresAt: z.string().datetime({ offset: true }).optional(),

    representativeName: z.string().trim().max(160).optional(),

    representativeRelationship: z.string().trim().max(100).optional(),

    representativeAuthorityReference: z.string().trim().max(200).optional(),

    consentDocumentId: z.string().uuid().optional(),

    capturedByUserId: z.string().uuid().optional(),

    revocationReason: z.string().trim().max(1000).optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((consent, context) => {
    if (
      consent.status === "GRANTED" &&
      !consent.grantedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["grantedAt"],
        message: "Granted consent requires a grant timestamp.",
      });
    }

    if (
      consent.status === "DENIED" &&
      !consent.deniedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deniedAt"],
        message: "Denied consent requires a denial timestamp.",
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
      consent.status === "REVOKED" &&
      !consent.revocationReason
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["revocationReason"],
        message: "Revoked consent requires a recorded reason.",
      });
    }

    if (
      consent.expiresAt &&
      consent.grantedAt &&
      new Date(consent.expiresAt).getTime() <=
        new Date(consent.grantedAt).getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expiresAt"],
        message: "Consent expiration must follow the grant timestamp.",
      });
    }

    if (
      consent.method === "AUTHORIZED_REPRESENTATIVE" &&
      (!consent.representativeName ||
        !consent.representativeRelationship ||
        !consent.representativeAuthorityReference)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["representativeAuthorityReference"],
        message:
          "Representative consent requires identity, relationship, and authority documentation.",
      });
    }

    if (
      new Set(consent.authorizedAgencyIds).size !==
      consent.authorizedAgencyIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["authorizedAgencyIds"],
        message: "Authorized agency IDs cannot contain duplicates.",
      });
    }

    if (
      new Set(consent.authorizedUserIds).size !==
      consent.authorizedUserIds.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["authorizedUserIds"],
        message: "Authorized user IDs cannot contain duplicates.",
      });
    }

    if (consent.updatedAt < consent.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message: "Updated timestamp cannot precede creation timestamp.",
      });
    }
  });

export type ConsentRecord = z.infer<
  typeof ConsentRecordSchema
>;

export type ConsentRecordStatus = z.infer<
  typeof ConsentRecordStatusSchema
>;

export type ConsentMethod = z.infer<
  typeof ConsentMethodSchema
>;

export type ConsentInformationCategory = z.infer<
  typeof ConsentInformationCategorySchema
>;

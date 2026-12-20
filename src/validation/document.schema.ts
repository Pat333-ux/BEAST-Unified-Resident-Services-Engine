
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Document Validation Schema
 *
 * Standardizes document metadata for resident
 * applications, supporting records, and agency
 * submissions.
 *
 * This schema validates metadata only.
 * Actual document storage and access security
 * must be implemented separately.
 */

export const DocumentCategorySchema = z.enum([
  "IDENTITY",
  "INCOME_VERIFICATION",
  "RESIDENCY_VERIFICATION",
  "HOUSEHOLD_DOCUMENT",
  "BENEFIT_DOCUMENT",
  "MEDICAL_DOCUMENT",
  "HOUSING_DOCUMENT",
  "EMPLOYMENT_DOCUMENT",
  "AGENCY_CORRESPONDENCE",
  "OTHER",
]);

export const DocumentStatusSchema = z.enum([
  "UPLOADED",
  "PENDING_REVIEW",
  "VERIFIED",
  "REJECTED",
  "EXPIRED",
  "ARCHIVED",
]);

export const DocumentSchema = z.object({

  documentId: z.string().uuid(),

  residentId: z.string().uuid(),

  householdId: z.string().uuid().optional(),

  caseId: z.string().uuid().optional(),

  benefitId: z.string().uuid().optional(),

  category: DocumentCategorySchema,

  documentName: z.string().min(2).max(200),

  description: z.string().max(1000).optional(),

  mimeType: z.enum([
    "application/pdf",
    "image/jpeg",
    "image/png",
    "text/plain",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]),

  fileSizeBytes: z.number().int().positive().max(
    20 * 1024 * 1024
  ),

  storageReference: z.string().min(1).max(500),

  checksumSha256: z.string().regex(/^[a-f0-9]{64}$/i),

  status: DocumentStatusSchema.default("UPLOADED"),

  uploadedAt: z.coerce.date(),

  reviewedAt: z.coerce.date().optional(),

  reviewedBy: z.string().uuid().optional(),

  expirationDate: z.coerce.date().optional(),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),

}).superRefine((document, context) => {

  if (
    document.status === "VERIFIED" &&
    (!document.reviewedAt || !document.reviewedBy)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["reviewedAt"],
      message: "Verified documents require reviewer identification and timestamp.",
    });
  }

  if (
    document.status === "REJECTED" &&
    (!document.reviewedAt || !document.reviewedBy)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["reviewedAt"],
      message: "Rejected documents require reviewer identification and timestamp.",
    });
  }

  if (document.updatedAt < document.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }

});

export type DocumentInput = z.input<typeof DocumentSchema>;

export type DocumentRecord = z.infer<typeof DocumentSchema>;

export type DocumentCategory = z.infer<
  typeof DocumentCategorySchema
>;

export type DocumentStatus = z.infer<
  typeof DocumentStatusSchema
>;

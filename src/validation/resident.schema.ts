
/**
 * BEAST System 3.0
 * Unified Resident Services Engine
 *
 * File: src/validation/resident.schema.ts
 * Division: 001 - Resident Identity
 *
 * Runtime validation for resident registration,
 * profile updates, and resident record integrity.
 */

import { z } from "zod";

import {
  CONTACT_METHODS,
} from "../domain/constants";

// --------------------------------------------------
// 1. SHARED VALIDATION RULES
// --------------------------------------------------

const optionalEmailSchema = z
  .string()
  .trim()
  .email("Invalid email address")
  .max(254)
  .optional();

const optionalPhoneSchema = z
  .string()
  .trim()
  .min(7, "Phone number is too short")
  .max(25, "Phone number is too long")
  .regex(
    /^[+0-9().\-\s]+$/,
    "Phone number contains invalid characters"
  )
  .optional();

const preferredNameSchema = z
  .string()
  .trim()
  .min(1, "Preferred name is required")
  .max(100, "Preferred name exceeds 100 characters");

// --------------------------------------------------
// 2. CONTACT PREFERENCES
// --------------------------------------------------

export const residentContactSchema = z.object({
  email: optionalEmailSchema,

  phone: optionalPhoneSchema,

  preferredLanguage: z
    .string()
    .trim()
    .min(2)
    .max(35)
    .optional(),

  preferredContactMethod: z
    .enum(CONTACT_METHODS)
    .optional(),
}).strict().superRefine((data, context) => {
  if (
    data.preferredContactMethod === "email" &&
    !data.email
  ) {
    context.addIssue({
      code: "custom",
      path: ["email"],
      message: "Email is required for email contact",
    });
  }

  if (
    ["phone", "text"].includes(
      data.preferredContactMethod ?? ""
    ) &&
    !data.phone
  ) {
    context.addIssue({
      code: "custom",
      path: ["phone"],
      message: "Phone is required for this contact method",
    });
  }
});

// --------------------------------------------------
// 3. RESIDENT REGISTRATION
// --------------------------------------------------

export const createResidentSchema = z.object({
  preferredName: preferredNameSchema,

  email: optionalEmailSchema,

  phone: optionalPhoneSchema,

  preferredLanguage: z
    .string()
    .trim()
    .min(2)
    .max(35)
    .optional(),

  preferredContactMethod: z
    .enum(CONTACT_METHODS)
    .optional(),
}).strict().superRefine((data, context) => {
  if (!data.email && !data.phone) {
    context.addIssue({
      code: "custom",
      path: ["email"],
      message:
        "At least one contact method must be provided",
    });
  }

  if (
    data.preferredContactMethod === "email" &&
    !data.email
  ) {
    context.addIssue({
      code: "custom",
      path: ["email"],
      message: "Email is required for email contact",
    });
  }

  if (
    ["phone", "text"].includes(
      data.preferredContactMethod ?? ""
    ) &&
    !data.phone
  ) {
    context.addIssue({
      code: "custom",
      path: ["phone"],
      message: "Phone is required for this contact method",
    });
  }
});

// --------------------------------------------------
// 4. RESIDENT PROFILE UPDATE
// --------------------------------------------------

export const updateResidentSchema = z.object({
  preferredName: preferredNameSchema.optional(),

  email: optionalEmailSchema,

  phone: optionalPhoneSchema,

  preferredLanguage: z
    .string()
    .trim()
    .min(2)
    .max(35)
    .optional(),

  preferredContactMethod: z
    .enum(CONTACT_METHODS)
    .optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "At least one field must be provided",
  }
).superRefine((data, context) => {
  if (
    data.preferredContactMethod === "email" &&
    data.email === undefined
  ) {
    context.addIssue({
      code: "custom",
      path: ["email"],
      message:
        "Supply an email address when selecting email contact",
    });
  }

  if (
    ["phone", "text"].includes(
      data.preferredContactMethod ?? ""
    ) &&
    data.phone === undefined
  ) {
    context.addIssue({
      code: "custom",
      path: ["phone"],
      message:
        "Supply a phone number when selecting this contact method",
    });
  }
});

// --------------------------------------------------
// 5. RESIDENT IDENTIFIER VALIDATION
// --------------------------------------------------

export const residentIdSchema = z
  .string()
  .uuid("Invalid resident identifier");

// --------------------------------------------------
// 6. VALIDATION TYPE EXPORTS
// --------------------------------------------------

export type CreateResidentInput = z.infer<
  typeof createResidentSchema
>;

export type UpdateResidentInput = z.infer<
  typeof updateResidentSchema
>;

export type ResidentContactInput = z.infer<
  typeof residentContactSchema
>;

// --------------------------------------------------
// 7. VALIDATION HELPERS
// --------------------------------------------------

export function validateCreateResident(
  input: unknown
) {
  return createResidentSchema.safeParse(input);
}

export function validateUpdateResident(
  input: unknown
) {
  return updateResidentSchema.safeParse(input);
}

export function validateResidentId(
  input: unknown
) {
  return residentIdSchema.safeParse(input);
}

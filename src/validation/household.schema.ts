
/**
 * BEAST System 3.0
 * Unified Resident Services Engine
 *
 * File: src/validation/household.schema.ts
 * Division: 002 - Household Assessment
 *
 * Validates household records, membership,
 * relationships, and household service assessments.
 */

import { z } from "zod";

import {
  SERVICE_CATEGORIES,
  PRIORITY_LEVELS,
} from "../domain/constants";

// --------------------------------------------------
// 1. SHARED IDENTIFIER VALIDATION
// --------------------------------------------------

const entityIdSchema = z
  .string()
  .uuid("Invalid entity identifier");

// --------------------------------------------------
// 2. HOUSEHOLD RELATIONSHIP VALIDATION
// --------------------------------------------------

export const householdRelationshipSchema = z.enum([
  "self",
  "spouse",
  "child",
  "parent",
  "relative",
  "other",
]);

// --------------------------------------------------
// 3. HOUSEHOLD MEMBER VALIDATION
// --------------------------------------------------

export const householdMemberSchema = z.object({
  residentId: entityIdSchema,

  relationship: householdRelationshipSchema,

  isPrimaryContact: z.boolean().default(false),
}).strict();

// --------------------------------------------------
// 4. HOUSEHOLD CREATION
// --------------------------------------------------

export const createHouseholdSchema = z.object({
  primaryResidentId: entityIdSchema,

  members: z
    .array(householdMemberSchema)
    .min(1, "At least one household member is required")
    .max(50, "Household exceeds maximum supported size"),

  postalCode: z
    .string()
    .trim()
    .regex(
      /^\d{5}(-\d{4})?$/,
      "Invalid US postal code"
    )
    .optional(),

  state: z
    .string()
    .trim()
    .length(2, "Use a two-letter state code")
    .regex(/^[A-Za-z]{2}$/)
    .transform((value) => value.toUpperCase())
    .optional(),
}).strict().superRefine((data, context) => {
  const residentIds = data.members.map(
    (member) => member.residentId
  );

  if (
    new Set(residentIds).size !== residentIds.length
  ) {
    context.addIssue({
      code: "custom",
      path: ["members"],
      message: "Duplicate household members are not permitted",
    });
  }

  if (!residentIds.includes(data.primaryResidentId)) {
    context.addIssue({
      code: "custom",
      path: ["primaryResidentId"],
      message:
        "Primary resident must be included in household members",
    });
  }

  const primaryContacts = data.members.filter(
    (member) => member.isPrimaryContact
  );

  if (primaryContacts.length > 1) {
    context.addIssue({
      code: "custom",
      path: ["members"],
      message:
        "Only one primary contact may be designated",
    });
  }

  if (
    primaryContacts.length === 1 &&
    primaryContacts[0].residentId !== data.primaryResidentId
  ) {
    context.addIssue({
      code: "custom",
      path: ["members"],
      message:
        "The primary contact must match the primary resident",
    });
  }
});

// --------------------------------------------------
// 5. HOUSEHOLD UPDATE VALIDATION
// --------------------------------------------------

export const updateHouseholdSchema = z.object({
  primaryResidentId: entityIdSchema.optional(),

  members: z
    .array(householdMemberSchema)
    .min(1)
    .max(50)
    .optional(),

  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}(-\d{4})?$/)
    .optional(),

  state: z
    .string()
    .trim()
    .length(2)
    .regex(/^[A-Za-z]{2}$/)
    .transform((value) => value.toUpperCase())
    .optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "At least one update field is required",
  }
);

// --------------------------------------------------
// 6. HOUSEHOLD ASSESSMENT VALIDATION
// --------------------------------------------------

export const householdAssessmentSchema = z.object({
  householdId: entityIdSchema,

  identifiedNeeds: z
    .array(z.enum(SERVICE_CATEGORIES))
    .min(1, "At least one service need is required")
    .max(10),

  priority: z.enum(PRIORITY_LEVELS),

  assessedBy: entityIdSchema.optional(),

  notes: z
    .string()
    .trim()
    .max(2000, "Assessment notes exceed maximum length")
    .optional(),
}).strict().superRefine((data, context) => {
  if (
    new Set(data.identifiedNeeds).size !==
    data.identifiedNeeds.length
  ) {
    context.addIssue({
      code: "custom",
      path: ["identifiedNeeds"],
      message: "Duplicate service categories are not permitted",
    });
  }
});

// --------------------------------------------------
// 7. HOUSEHOLD IDENTIFIER VALIDATION
// --------------------------------------------------

export const householdIdSchema = entityIdSchema;

// --------------------------------------------------
// 8. EXPORTED TYPES
// --------------------------------------------------

export type CreateHouseholdInput = z.infer<
  typeof createHouseholdSchema
>;

export type UpdateHouseholdInput = z.infer<
  typeof updateHouseholdSchema
>;

export type HouseholdMemberInput = z.infer<
  typeof householdMemberSchema
>;

export type HouseholdAssessmentInput = z.infer<
  typeof householdAssessmentSchema
>;

// --------------------------------------------------
// 9. VALIDATION HELPERS
// --------------------------------------------------

export function validateCreateHousehold(
  input: unknown
) {
  return createHouseholdSchema.safeParse(input);
}

export function validateUpdateHousehold(
  input: unknown
) {
  return updateHouseholdSchema.safeParse(input);
}

export function validateHouseholdAssessment(
  input: unknown
) {
  return householdAssessmentSchema.safeParse(input);
}

export function validateHouseholdId(
  input: unknown
) {
  return householdIdSchema.safeParse(input);
}

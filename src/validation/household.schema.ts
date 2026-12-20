
import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Household Validation Schema
 *
 * Validates household composition, relationships,
 * household size, and non-identifying household
 * information used for resident service coordination.
 */

export const HouseholdMemberSchema = z.object({
  residentId: z.string().uuid(),

  relationship: z.enum([
    "self",
    "spouse",
    "partner",
    "child",
    "parent",
    "guardian",
    "sibling",
    "relative",
    "other",
  ]),

  isPrimaryContact: z.boolean().default(false),

  isDependent: z.boolean().default(false),
});

export const HouseholdSchema = z.object({
  householdId: z.string().uuid(),

  primaryResidentId: z.string().uuid(),

  members: z.array(HouseholdMemberSchema).min(1),

  householdSize: z.number().int().min(1).max(50),

  housingStatus: z.enum([
    "stable",
    "temporary",
    "shelter",
    "transitional",
    "homeless",
    "unknown",
  ]).default("unknown"),

  preferredLanguage: z.string().min(2).max(50).optional(),

  accessibilityNeeds: z.array(
    z.string().min(1).max(100)
  ).default([]),

  createdAt: z.coerce.date(),

  updatedAt: z.coerce.date(),
}).superRefine((household, context) => {
  if (household.householdSize !== household.members.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["householdSize"],
      message: "Household size must match the number of registered members.",
    });
  }

  const primaryMemberExists = household.members.some(
    (member) => member.residentId === household.primaryResidentId
  );

  if (!primaryMemberExists) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["primaryResidentId"],
      message: "Primary resident must be included in household members.",
    });
  }

  const residentIds = household.members.map(
    (member) => member.residentId
  );

  if (new Set(residentIds).size !== residentIds.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["members"],
      message: "A resident cannot appear more than once in a household.",
    });
  }

  if (household.updatedAt < household.createdAt) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["updatedAt"],
      message: "Updated date cannot precede creation date.",
    });
  }
});

export type HouseholdInput = z.input<typeof HouseholdSchema>;

export type HouseholdRecord = z.infer<typeof HouseholdSchema>;

export type HouseholdMember = z.infer<
  typeof HouseholdMemberSchema
>;

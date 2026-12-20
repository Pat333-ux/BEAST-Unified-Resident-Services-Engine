
import { z } from "zod";

export const AgencyUserRoleSchema = z.enum([
  "AGENCY_ADMIN",
  "CASE_MANAGER",
  "BENEFITS_SPECIALIST",
  "SOCIAL_WORKER",
  "RESOURCE_COORDINATOR",
  "INTAKE_SPECIALIST",
  "SUPERVISOR",
  "READ_ONLY",
]);

export const AgencyUserStatusSchema = z.enum([
  "INVITED",
  "PENDING_APPROVAL",
  "ACTIVE",
  "SUSPENDED",
  "DISABLED",
]);

export const AgencyUserSchema = z
  .object({
    id: z.string().uuid(),

    agencyId: z.string().uuid(),

    userId: z.string().uuid(),

    role: AgencyUserRoleSchema,

    status: AgencyUserStatusSchema.default("INVITED"),

    department: z.string().trim().max(160).optional(),

    jobTitle: z.string().trim().max(160).optional(),

    workEmail: z.string().email(),

    workPhone: z.string().trim().max(30).optional(),

    invitedByUserId: z.string().uuid().optional(),

    invitedAt: z.string().datetime({ offset: true }).optional(),

    approvedByUserId: z.string().uuid().optional(),

    approvedAt: z.string().datetime({ offset: true }).optional(),

    activatedAt: z.string().datetime({ offset: true }).optional(),

    suspendedAt: z.string().datetime({ offset: true }).optional(),

    suspensionReason: z.string().trim().max(1000).optional(),

    lastAccessAt: z.string().datetime({ offset: true }).optional(),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((agencyUser, context) => {
    if (
      agencyUser.status === "ACTIVE" &&
      !agencyUser.activatedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["activatedAt"],
        message: "Active agency users require an activation timestamp.",
      });
    }

    if (
      agencyUser.status === "PENDING_APPROVAL" &&
      !agencyUser.approvedByUserId
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["approvedByUserId"],
        message:
          "Pending approval records must identify the approving authority.",
      });
    }

    if (
      agencyUser.status === "SUSPENDED" &&
      (!agencyUser.suspendedAt ||
        !agencyUser.suspensionReason)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["suspensionReason"],
        message:
          "Suspended agency users require a timestamp and reason.",
      });
    }

    if (
      agencyUser.approvedAt &&
      !agencyUser.approvedByUserId
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["approvedByUserId"],
        message:
          "Approval timestamps require an approving user identifier.",
      });
    }

    if (agencyUser.updatedAt < agencyUser.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message:
          "Updated timestamp cannot precede creation timestamp.",
      });
    }
  });

export type AgencyUser = z.infer<typeof AgencyUserSchema>;

export type AgencyUserRole = z.infer<
  typeof AgencyUserRoleSchema
>;

export type AgencyUserStatus = z.infer<
  typeof AgencyUserStatusSchema
>;

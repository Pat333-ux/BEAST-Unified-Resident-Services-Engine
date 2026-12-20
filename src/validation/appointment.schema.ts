
import { z } from "zod";

export const AppointmentTypeSchema = z.enum([
  "BENEFITS_INTERVIEW",
  "AGENCY_VISIT",
  "RESIDENT_CONSULTATION",
  "CASE_REVIEW",
  "DOCUMENT_ASSISTANCE",
  "HOUSING_SUPPORT",
  "HEALTHCARE_REFERRAL",
  "FAMILY_SUPPORT",
  "FOLLOW_UP",
  "OTHER",
]);

export const AppointmentStatusSchema = z.enum([
  "REQUESTED",
  "SCHEDULED",
  "CONFIRMED",
  "CHECKED_IN",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "RESCHEDULED",
]);

export const AppointmentModeSchema = z.enum([
  "IN_PERSON",
  "PHONE",
  "VIDEO",
  "HOME_VISIT",
]);

export const AppointmentSchema = z
  .object({
    id: z.string().uuid(),

    residentId: z.string().uuid(),

    householdId: z.string().uuid().optional(),

    caseId: z.string().uuid().optional(),

    referralId: z.string().uuid().optional(),

    agencyId: z.string().uuid().optional(),

    assignedWorkerId: z.string().uuid().optional(),

    type: AppointmentTypeSchema,

    status: AppointmentStatusSchema.default("REQUESTED"),

    mode: AppointmentModeSchema,

    title: z.string().trim().min(3).max(160),

    description: z.string().trim().max(2000).optional(),

    location: z.string().trim().max(300).optional(),

    startsAt: z.string().datetime({ offset: true }),

    endsAt: z.string().datetime({ offset: true }),

    confirmationRequired: z.boolean().default(true),

    confirmedAt: z.string().datetime({ offset: true }).optional(),

    checkedInAt: z.string().datetime({ offset: true }).optional(),

    completedAt: z.string().datetime({ offset: true }).optional(),

    cancelledAt: z.string().datetime({ offset: true }).optional(),

    cancellationReason: z.string().trim().max(1000).optional(),

    outcomeNotes: z.string().trim().max(3000).optional(),

    reminderEnabled: z.boolean().default(true),

    reminderLeadHours: z
      .array(z.number().int().min(0).max(720))
      .default([24, 2]),

    createdAt: z.string().datetime({ offset: true }),

    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((appointment, context) => {
    if (
      new Date(appointment.endsAt).getTime() <=
      new Date(appointment.startsAt).getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "Appointment must end after it starts.",
      });
    }

    if (
      appointment.status === "CONFIRMED" &&
      appointment.confirmationRequired &&
      !appointment.confirmedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmedAt"],
        message: "Confirmed appointments require a confirmation timestamp.",
      });
    }

    if (
      appointment.status === "CHECKED_IN" &&
      !appointment.checkedInAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkedInAt"],
        message: "Checked-in appointments require a check-in timestamp.",
      });
    }

    if (
      appointment.status === "COMPLETED" &&
      !appointment.completedAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["completedAt"],
        message: "Completed appointments require a completion timestamp.",
      });
    }

    if (
      appointment.status === "CANCELLED" &&
      !appointment.cancelledAt
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cancelledAt"],
        message: "Cancelled appointments require a cancellation timestamp.",
      });
    }

    if (
      appointment.status === "CANCELLED" &&
      !appointment.cancellationReason
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cancellationReason"],
        message: "Cancelled appointments require a reason.",
      });
    }

    if (appointment.updatedAt < appointment.createdAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["updatedAt"],
        message: "Updated timestamp cannot precede creation timestamp.",
      });
    }

    if (
      new Set(appointment.reminderLeadHours).size !==
      appointment.reminderLeadHours.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reminderLeadHours"],
        message: "Reminder intervals cannot contain duplicates.",
      });
    }
  });

export type Appointment = z.infer<typeof AppointmentSchema>;

export type AppointmentType = z.infer<
  typeof AppointmentTypeSchema
>;

export type AppointmentStatus = z.infer<
  typeof AppointmentStatusSchema
>;

export type AppointmentMode = z.infer<
  typeof AppointmentModeSchema
>;


import { z } from "zod";

/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Audit Event Validation Schema
 *
 * Standardizes security, administrative,
 * resident-service, and agency activity events.
 *
 * This schema validates audit records.
 * Immutable storage and cryptographic integrity
 * must be implemented separately.
 */

export const AuditEventTypeSchema = z.enum([
  "RESIDENT_CREATED",
  "RESIDENT_UPDATED",
  "HOUSEHOLD_CREATED",
  "BENEFIT_CREATED",
  "BENEFIT_UPDATED",
  "REFERRAL_CREATED",
  "REFERRAL_UPDATED",
  "AGENCY_REGISTERED",
  "SERVICE_REGISTERED",
  "CASE_CREATED",
  "CASE_UPDATED",
  "CONSENT_GRANTED",
  "CONSENT_REVOKED",
  "DOCUMENT_ACCESSED",
  "AUTHENTICATION_SUCCESS",
  "AUTHENTICATION_FAILURE",
  "ACCESS_DENIED",
  "ADMINISTRATIVE_ACTION",
  "SYSTEM_EVENT",
]);

export const AuditActorTypeSchema = z.enum([
  "RESIDENT",
  "AGENCY_WORKER",
  "ADMINISTRATOR",
  "SYSTEM",
  "AUTHORIZED_PARTNER",
]);

export const AuditEventSchema = z.object({

  eventId: z.string().uuid(),

  eventType: AuditEventTypeSchema,

  actorId: z.string().uuid().optional(),

  actorType: AuditActorTypeSchema,

  organizationId: z.string().uuid().optional(),

  resourceType: z.string().min(2).max(100),

  resourceId: z.string().min(1).max(150),

  action: z.string().min(2).max(150),

  outcome: z.enum([
    "SUCCESS",
    "FAILURE",
    "DENIED",
  ]),

  occurredAt: z.coerce.date(),

  correlationId: z.string().uuid().optional(),

  requestId: z.string().max(150).optional(),

  sourceSystem: z.string().min(2).max(100),

  reasonCode: z.string().max(100).optional(),

  metadata: z.record(
    z.string(),
    z.union([
      z.string(),
      z.number(),
      z.boolean(),
      z.null(),
    ])
  ).default({}),

  previousEventHash: z.string()
    .regex(/^[a-f0-9]{64}$/i)
    .optional(),

  eventHash: z.string()
    .regex(/^[a-f0-9]{64}$/i)
    .optional(),

  createdAt: z.coerce.date(),

}).superRefine((event, context) => {

  if (
    event.actorType !== "SYSTEM" &&
    !event.actorId
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["actorId"],
      message: "Non-system audit events require an actor identifier.",
    });
  }

  if (
    event.outcome === "DENIED" &&
    !event.reasonCode
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["reasonCode"],
      message: "Denied actions require a reason code.",
    });
  }

  if (
    event.eventHash &&
    !event.previousEventHash
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["previousEventHash"],
      message: "Chained audit events require a previous event hash.",
    });
  }

});

export type AuditEventInput = z.input<typeof AuditEventSchema>;

export type AuditEventRecord = z.infer<typeof AuditEventSchema>;

export type AuditEventType = z.infer<
  typeof AuditEventTypeSchema
>;

export type AuditActorType = z.infer<
  typeof AuditActorTypeSchema
>;

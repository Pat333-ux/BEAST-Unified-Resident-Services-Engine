
import type { PrismaClient } from "@prisma/client";

/**
 * Canonical registry of Prisma model delegates.
 *
 * The keys are application-level model names.
 * The values are the generated Prisma Client delegate properties.
 */
export const PRISMA_MODEL_MAP = {
  resident: "resident",
  household: "household",
  householdMember: "householdMember",
  benefit: "benefit",
  referral: "referral",
  agency: "agency",
  service: "service",
  caseRecord: "caseRecord",
  auditEvent: "auditEvent",
  document: "document",
  notification: "notification",
} as const;

export type PrismaModelName = keyof typeof PRISMA_MODEL_MAP;

export type PrismaDelegateName =
  (typeof PRISMA_MODEL_MAP)[PrismaModelName];

/**
 * Returns true when a name is registered as a supported model.
 */
export function isPrismaModelName(
  value: string,
): value is PrismaModelName {
  return Object.prototype.hasOwnProperty.call(
    PRISMA_MODEL_MAP,
    value,
  );
}

/**
 * Resolves an application model name to its Prisma delegate.
 *
 * The generated Prisma Client must be refreshed after schema changes
 * before all registered delegates are available.
 */
export function getPrismaModel(
  client: PrismaClient,
  modelName: PrismaModelName,
): unknown {
  const delegateName = PRISMA_MODEL_MAP[modelName];
  const delegate = client[delegateName];

  if (!delegate) {
    throw new Error(
      `Prisma delegate "${delegateName}" is unavailable. ` +
      "Run Prisma Client generation and verify the database schema.",
    );
  }

  return delegate;
}

/**
 * Checks whether a registered model delegate is available
 * on the supplied Prisma Client instance.
 */
export function hasPrismaModel(
  client: PrismaClient,
  modelName: PrismaModelName,
): boolean {
  const delegateName = PRISMA_MODEL_MAP[modelName];

  return (
    Object.prototype.hasOwnProperty.call(client, delegateName) &&
    client[delegateName] !== undefined
  );
}

/**
 * Returns all application-level model names.
 */
export function getPrismaModelNames(): PrismaModelName[] {
  return Object.keys(PRISMA_MODEL_MAP) as PrismaModelName[];
}

/**
 * Returns the generated Prisma delegate property for a model.
 */
export function getPrismaDelegateName(
  modelName: PrismaModelName,
): PrismaDelegateName {
  return PRISMA_MODEL_MAP[modelName];
}

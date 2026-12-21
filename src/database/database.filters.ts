
/**
 * Database filtering utilities for BEAST Unified Resident Services Engine.
 *
 * Provides validated, reusable filters for resident and household
 * database queries.
 *
 * Security principle:
 * User-provided filters must never bypass authorization rules.
 * Authorization constraints must be applied independently.
 */

export type FilterValue =
  | string
  | number
  | boolean
  | Date
  | null;

export type FilterOperator =
  | "equals"
  | "not"
  | "contains"
  | "startsWith"
  | "endsWith"
  | "in"
  | "notIn"
  | "gt"
  | "gte"
  | "lt"
  | "lte";

export interface DatabaseFilter {
  field: string;
  operator: FilterOperator;
  value: FilterValue | FilterValue[];
}

export interface FilterDefinition {
  allowedFields: readonly string[];
  allowedOperators: readonly FilterOperator[];
  maxFilters?: number;
}

export interface ValidatedFilters {
  filters: DatabaseFilter[];
}

/**
 * Validates filter structure against an explicit field/operator allowlist.
 */
export function validateDatabaseFilters(
  filters: DatabaseFilter[],
  definition: FilterDefinition,
): ValidatedFilters {
  const maxFilters = definition.maxFilters ?? 20;

  if (!Array.isArray(filters)) {
    throw new Error("Filters must be provided as an array.");
  }

  if (filters.length > maxFilters) {
    throw new Error("Too many database filters supplied.");
  }

  const validated = filters.map((filter) => {
    if (
      !definition.allowedFields.includes(filter.field)
    ) {
      throw new Error("Unsupported database filter field.");
    }

    if (
      !definition.allowedOperators.includes(filter.operator)
    ) {
      throw new Error("Unsupported database filter operator.");
    }

    if (
      filter.value === undefined ||
      (Array.isArray(filter.value) && filter.value.length === 0)
    ) {
      throw new Error("Invalid database filter value.");
    }

    if (
      ["in", "notIn"].includes(filter.operator) &&
      !Array.isArray(filter.value)
    ) {
      throw new Error(
        "The selected filter operator requires an array value.",
      );
    }

    if (
      !["in", "notIn"].includes(filter.operator) &&
      Array.isArray(filter.value)
    ) {
      throw new Error(
        "This filter operator does not accept an array value.",
      );
    }

    return {
      field: filter.field,
      operator: filter.operator,
      value: filter.value,
    };
  });

  return { filters: validated };
}

/**
 * Builds a Prisma-compatible filter object.
 *
 * Callers must use this only with fields and operators that have
 * already been approved for the relevant Prisma model.
 */
export function buildPrismaWhere(
  filters: DatabaseFilter[],
): Record<string, unknown> {
  const where: Record<string, unknown> = {};

  for (const filter of filters) {
    where[filter.field] = {
      [filter.operator]: filter.value,
    };
  }

  return where;
}

/**
 * Combines validated user filters with mandatory authorization filters.
 *
 * Authorization filters remain separate from user-controlled criteria.
 */
export function combineAuthorizedFilters(
  authorizationWhere: Record<string, unknown>,
  userWhere: Record<string, unknown>,
): Record<string, unknown> {
  return {
    AND: [
      authorizationWhere,
      userWhere,
    ],
  };
}

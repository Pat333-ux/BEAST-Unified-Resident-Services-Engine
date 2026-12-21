
/**
 * Central database constants for BEAST Unified Resident Services Engine.
 *
 * Keeps database limits, operational defaults, and configuration values
 * consistent across infrastructure and repository modules.
 */

export const DATABASE_CONSTANTS = {
  /**
   * Pagination defaults.
   */
  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_PAGE_SIZE: 25,
    MAX_PAGE_SIZE: 100,
  },

  /**
   * Transaction configuration.
   */
  TRANSACTIONS: {
    DEFAULT_MAX_WAIT_MS: 5000,
    DEFAULT_TIMEOUT_MS: 10000,
    SERIALIZABLE_TIMEOUT_MS: 15000,
  },

  /**
   * Database health monitoring.
   */
  HEALTH: {
    DEFAULT_TIMEOUT_MS: 5000,
  },

  /**
   * Query safeguards.
   */
  QUERY: {
    MAX_FILTERS: 20,
    MAX_SORT_FIELDS: 3,
  },

  /**
   * Database connection safeguards.
   */
  CONNECTION: {
    DEFAULT_POOL_TIMEOUT_MS: 10000,
  },
} as const;

/**
 * Approved database sort directions.
 */
export const DATABASE_SORT_DIRECTIONS = [
  "asc",
  "desc",
] as const;

/**
 * Standard database health states.
 */
export const DATABASE_HEALTH_STATUSES = [
  "healthy",
  "unhealthy",
] as const;

/**
 * Standard database operation categories.
 */
export const DATABASE_OPERATIONS = {
  CREATE: "create",
  READ: "read",
  UPDATE: "update",
  DELETE: "delete",
  TRANSACTION: "transaction",
  HEALTH_CHECK: "health_check",
} as const;

/**
 * Database configuration environment variable names.
 *
 * Values are intentionally not stored in source control.
 */
export const DATABASE_ENVIRONMENT_VARIABLES = {
  DATABASE_URL: "DATABASE_URL",
  DIRECT_URL: "DIRECT_URL",
  NODE_ENV: "NODE_ENV",
} as const;

/**
 * Runtime helper for reading positive integer configuration values.
 */
export function readPositiveInteger(
  value: string | undefined,
  fallback: number,
): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed <= 0
  ) {
    return fallback;
  }

  return parsed;
}

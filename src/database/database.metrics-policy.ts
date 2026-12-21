
export interface DatabaseMetricsPolicy {
  enabled: boolean;
  maxSamples: number;
  minimumDurationMs: number;
  allowedOperationPattern: RegExp;
  allowFailureDetails: boolean;
}

export const DEFAULT_DATABASE_METRICS_POLICY: DatabaseMetricsPolicy = {
  enabled: true,
  maxSamples: 1000,
  minimumDurationMs: 0,
  allowedOperationPattern: /^[a-zA-Z0-9_.:-]{1,100}$/,
  allowFailureDetails: false,
};

export class DatabaseMetricsPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseMetricsPolicyError";
  }
}

/**
 * Validates a database metrics policy before use.
 */
export function validateDatabaseMetricsPolicy(
  policy: DatabaseMetricsPolicy,
): void {
  if (!Number.isInteger(policy.maxSamples) ||
      policy.maxSamples < 1 ||
      policy.maxSamples > 10000) {
    throw new DatabaseMetricsPolicyError(
      "maxSamples must be an integer between 1 and 10000.",
    );
  }

  if (!Number.isFinite(policy.minimumDurationMs) ||
      policy.minimumDurationMs < 0) {
    throw new DatabaseMetricsPolicyError(
      "minimumDurationMs must be a non-negative number.",
    );
  }

  if (!(policy.allowedOperationPattern instanceof RegExp)) {
    throw new DatabaseMetricsPolicyError(
      "allowedOperationPattern must be a regular expression.",
    );
  }
}

/**
 * Determines whether metrics collection is enabled.
 */
export function shouldCollectDatabaseMetric(
  policy: DatabaseMetricsPolicy,
  durationMs: number,
): boolean {
  validateDatabaseMetricsPolicy(policy);

  if (!policy.enabled) {
    return false;
  }

  if (!Number.isFinite(durationMs) || durationMs < 0) {
    return false;
  }

  return durationMs >= policy.minimumDurationMs;
}

/**
 * Validates operation names before they are recorded.
 */
export function validateDatabaseMetricOperation(
  operationName: string,
  policy: DatabaseMetricsPolicy = DEFAULT_DATABASE_METRICS_POLICY,
): string {
  validateDatabaseMetricsPolicy(policy);

  const normalized = operationName.trim();

  if (!normalized || !policy.allowedOperationPattern.test(normalized)) {
    throw new DatabaseMetricsPolicyError(
      "Database metric operation name is invalid.",
    );
  }

  return normalized;
}

/**
 * Returns a policy copy so callers cannot directly mutate the default.
 */
export function getDatabaseMetricsPolicy(
  overrides: Partial<DatabaseMetricsPolicy> = {},
): DatabaseMetricsPolicy {
  const policy: DatabaseMetricsPolicy = {
    ...DEFAULT_DATABASE_METRICS_POLICY,
    ...overrides,
  };

  validateDatabaseMetricsPolicy(policy);

  return policy;
}

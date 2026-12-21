
export interface DatabaseConfig {
  databaseUrl: string;
  connectionTimeoutMs: number;
  queryTimeoutMs: number;
  transactionTimeoutMs: number;
  maxRetries: number;
  retryDelayMs: number;
  loggingEnabled: boolean;
  metricsEnabled: boolean;
}

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

const DEFAULTS = {
  connectionTimeoutMs: 10000,
  queryTimeoutMs: 15000,
  transactionTimeoutMs: 30000,
  maxRetries: 3,
  retryDelayMs: 1000,
  loggingEnabled: false,
  metricsEnabled: true,
};

function readPositiveInteger(
  value: string | undefined,
  fallback: number,
  name: string,
  maximum: number,
): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1 ||
    parsed > maximum
  ) {
    throw new DatabaseConfigError(
      `${name} must be an integer between 1 and ${maximum}.`,
    );
  }

  return parsed;
}

function readBoolean(
  value: string | undefined,
  fallback: boolean,
  name: string,
): boolean {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "true" || normalized === "1") {
    return true;
  }

  if (normalized === "false" || normalized === "0") {
    return false;
  }

  throw new DatabaseConfigError(
    `${name} must be true, false, 1, or 0.`,
  );
}

export function loadDatabaseConfig(
  environment: Record<string, string | undefined>,
): DatabaseConfig {
  const databaseUrl = environment.DATABASE_URL?.trim();

  if (!databaseUrl) {
    throw new DatabaseConfigError(
      "DATABASE_URL is required.",
    );
  }

  return {
    databaseUrl,
    connectionTimeoutMs: readPositiveInteger(
      environment.DATABASE_CONNECTION_TIMEOUT_MS,
      DEFAULTS.connectionTimeoutMs,
      "DATABASE_CONNECTION_TIMEOUT_MS",
      120000,
    ),
    queryTimeoutMs: readPositiveInteger(
      environment.DATABASE_QUERY_TIMEOUT_MS,
      DEFAULTS.queryTimeoutMs,
      "DATABASE_QUERY_TIMEOUT_MS",
      300000,
    ),
    transactionTimeoutMs: readPositiveInteger(
      environment.DATABASE_TRANSACTION_TIMEOUT_MS,
      DEFAULTS.transactionTimeoutMs,
      "DATABASE_TRANSACTION_TIMEOUT_MS",
      300000,
    ),
    maxRetries: readPositiveInteger(
      environment.DATABASE_MAX_RETRIES,
      DEFAULTS.maxRetries,
      "DATABASE_MAX_RETRIES",
      10,
    ) - 1,
    retryDelayMs: readPositiveInteger(
      environment.DATABASE_RETRY_DELAY_MS,
      DEFAULTS.retryDelayMs,
      "DATABASE_RETRY_DELAY_MS",
      60000,
    ),
    loggingEnabled: readBoolean(
      environment.DATABASE_LOGGING_ENABLED,
      DEFAULTS.loggingEnabled,
      "DATABASE_LOGGING_ENABLED",
    ),
    metricsEnabled: readBoolean(
      environment.DATABASE_METRICS_ENABLED,
      DEFAULTS.metricsEnabled,
      "DATABASE_METRICS_ENABLED",
    ),
  };
}

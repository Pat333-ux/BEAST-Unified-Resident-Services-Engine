
import { prisma } from "./prisma.js";
import {
  validateAllPrismaModels,
  formatModelValidationResult,
  type ModelValidationResult,
} from "./database.model-validation.js";

export interface DatabaseStartupOptions {
  /**
   * Maximum number of connection attempts.
   */
  maxAttempts?: number;

  /**
   * Delay between failed connection attempts.
   */
  retryDelayMs?: number;

  /**
   * Whether to disconnect Prisma if startup fails.
   */
  disconnectOnFailure?: boolean;
}

export interface DatabaseStartupResult {
  connected: boolean;
  modelsValid: boolean;
  attempts: number;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  modelValidation: ModelValidationResult;
}

export class DatabaseStartupError extends Error {
  readonly attempts: number;
  readonly causeValue?: unknown;

  constructor(message: string, attempts: number, causeValue?: unknown) {
    super(message);
    this.name = "DatabaseStartupError";
    this.attempts = attempts;
    this.causeValue = causeValue;
  }
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

/**
 * Establishes database readiness.
 *
 * Model validation happens before the connection check.
 * Startup fails if required generated Prisma delegates are missing.
 */
export async function initializeDatabase(
  options: DatabaseStartupOptions = {},
): Promise<DatabaseStartupResult> {
  const maxAttempts = Math.max(
    1,
    Math.min(options.maxAttempts ?? 5, 10),
  );

  const retryDelayMs = Math.max(
    100,
    Math.min(options.retryDelayMs ?? 1000, 10000),
  );

  const startedAt = new Date();
  let attempts = 0;
  let connected = false;
  let lastError: unknown;

  const modelValidation = validateAllPrismaModels(prisma);

  if (!modelValidation.valid) {
    throw new DatabaseStartupError(
      formatModelValidationResult(modelValidation),
      attempts,
    );
  }

  try {
    while (attempts < maxAttempts && !connected) {
      attempts += 1;

      try {
        await prisma.$connect();
        await prisma.$queryRaw`SELECT 1`;
        connected = true;
      } catch (error) {
        lastError = error;

        if (attempts < maxAttempts) {
          await wait(retryDelayMs);
        }
      }
    }

    if (!connected) {
      throw new DatabaseStartupError(
        "Unable to establish a healthy PostgreSQL connection.",
        attempts,
        lastError,
      );
    }

    const completedAt = new Date();

    return {
      connected: true,
      modelsValid: true,
      attempts,
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
      durationMs: completedAt.getTime() - startedAt.getTime(),
      modelValidation,
    };
  } catch (error) {
    if (options.disconnectOnFailure ?? true) {
      await prisma.$disconnect().catch(() => undefined);
    }

    if (error instanceof DatabaseStartupError) {
      throw error;
    }

    throw new DatabaseStartupError(
      "Database initialization failed.",
      attempts,
      error,
    );
  }
}

/**
 * Shuts down the shared Prisma connection.
 *
 * Call this during graceful application shutdown.
 */
export async function shutdownDatabase(): Promise<void> {
  await prisma.$disconnect();
}


import { prisma } from "./prisma.js";

import {
  validateAllPrismaModels,
  type ModelValidationResult,
} from "./database.model-validation.js";

import {
  checkDatabaseMigrations,
  type MigrationCheckResult,
} from "./database.migration-check.js";

export type DatabaseReadinessStatus =
  | "READY"
  | "NOT_READY"
  | "DEGRADED";

export interface DatabaseReadinessResult {
  status: DatabaseReadinessStatus;
  ready: boolean;
  checkedAt: string;
  durationMs: number;
  checks: {
    models: {
      passed: boolean;
      result: ModelValidationResult;
    };
    connection: {
      passed: boolean;
      message: string;
    };
    migrations: {
      passed: boolean;
      result: MigrationCheckResult;
    };
  };
  issues: string[];
}

export interface DatabaseReadinessOptions {
  /**
   * Whether migration history must be current for readiness.
   */
  requireCurrentMigrations?: boolean;
}

/**
 * Performs a unified database readiness assessment.
 *
 * This function is read-only. It does not apply migrations,
 * modify records, or initialize resident-facing services.
 */
export async function checkDatabaseReadiness(
  options: DatabaseReadinessOptions = {},
): Promise<DatabaseReadinessResult> {
  const startedAt = Date.now();
  const checkedAt = new Date().toISOString();
  const issues: string[] = [];

  const modelResult = validateAllPrismaModels(prisma);
  const modelsPassed = modelResult.valid;

  if (!modelsPassed) {
    issues.push(
      `Missing Prisma models: ${modelResult.missingModels.join(", ")}`,
    );
  }

  let connectionPassed = false;
  let connectionMessage = "Database connection has not been checked.";

  if (modelsPassed) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      connectionPassed = true;
      connectionMessage = "PostgreSQL connection is healthy.";
    } catch (error) {
      connectionMessage =
        error instanceof Error
          ? error.message
          : "Unknown database connection failure.";

      issues.push(
        `Database connection failed: ${connectionMessage}`,
      );
    }
  } else {
    connectionMessage =
      "Connection check skipped because Prisma model validation failed.";
  }

  let migrationResult: MigrationCheckResult = {
    status: "UNKNOWN",
    databaseReachable: connectionPassed,
    totalMigrations: 0,
    appliedMigrations: 0,
    pendingMigrations: [],
    failedMigrations: [],
    checkedAt,
    message: "Migration check was not performed.",
  };

  if (connectionPassed) {
    migrationResult = await checkDatabaseMigrations({
      verifyConnection: false,
    });
  }

  const requireCurrentMigrations =
    options.requireCurrentMigrations ?? true;

  const migrationsPassed =
    connectionPassed &&
    migrationResult.status === "CURRENT";

  if (
    requireCurrentMigrations &&
    !migrationsPassed
  ) {
    issues.push(
      `Migration check: ${migrationResult.message}`,
    );
  }

  const ready =
    modelsPassed &&
    connectionPassed &&
    (!requireCurrentMigrations || migrationsPassed);

  const status: DatabaseReadinessStatus = ready
    ? "READY"
    : connectionPassed
      ? "DEGRADED"
      : "NOT_READY";

  return {
    status,
    ready,
    checkedAt,
    durationMs: Date.now() - startedAt,
    checks: {
      models: {
        passed: modelsPassed,
        result: modelResult,
      },
      connection: {
        passed: connectionPassed,
        message: connectionMessage,
      },
      migrations: {
        passed: migrationsPassed,
        result: migrationResult,
      },
    },
    issues,
  };
}

/**
 * Requires the database to meet the configured readiness criteria.
 */
export async function assertDatabaseReady(
  options: DatabaseReadinessOptions = {},
): Promise<DatabaseReadinessResult> {
  const result = await checkDatabaseReadiness(options);

  if (!result.ready) {
    throw new Error(
      `BEAST database is not ready (${result.status}): ${
        result.issues.join("; ")
      }`,
    );
  }

  return result;
}

/**
 * Produces a safe, concise readiness summary for operational logs.
 *
 * Does not include resident or household records.
 */
export function formatDatabaseReadiness(
  result: DatabaseReadinessResult,
): string {
  const lines = [
    `BEAST DATABASE STATUS: ${result.status}`,
    `Ready: ${result.ready}`,
    `Duration: ${result.durationMs}ms`,
    `Models: ${result.checks.models.passed ? "PASS" : "FAIL"}`,
    `Connection: ${result.checks.connection.passed ? "PASS" : "FAIL"}`,
    `Migrations: ${result.checks.migrations.passed ? "PASS" : "FAIL"}`,
  ];

  for (const issue of result.issues) {
    lines.push(`Issue: ${issue}`);
  }

  return lines.join("\n");
}

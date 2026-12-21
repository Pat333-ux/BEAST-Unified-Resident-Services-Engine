
import { prisma } from "./prisma.js";

import {
  validateAllPrismaModels,
  type ModelValidationResult,
} from "./database.model-validation.js";

import {
  checkDatabaseMigrations,
  type MigrationCheckResult,
} from "./database.migration-check.js";

export type DiagnosticSeverity =
  | "INFO"
  | "WARNING"
  | "ERROR";

export interface DiagnosticIssue {
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  component: string;
}

export interface DatabaseDiagnosticsResult {
  healthy: boolean;
  generatedAt: string;
  durationMs: number;
  connection: {
    available: boolean;
    responseTimeMs: number | null;
  };
  models: {
    valid: boolean;
    checkedCount: number;
    missingModels: string[];
  };
  migrations: {
    status: string;
    appliedCount: number;
    failedCount: number;
    pendingCount: number;
  };
  issues: DiagnosticIssue[];
}

export interface DatabaseDiagnosticsOptions {
  checkMigrations?: boolean;
  checkConnection?: boolean;
}

function createIssue(
  code: string,
  severity: DiagnosticSeverity,
  message: string,
  component: string,
): DiagnosticIssue {
  return {
    code,
    severity,
    message,
    component,
  };
}

/**
 * Collects operational database diagnostics.
 *
 * This function does not retrieve resident or household records.
 */
export async function collectDatabaseDiagnostics(
  options: DatabaseDiagnosticsOptions = {},
): Promise<DatabaseDiagnosticsResult> {
  const startedAt = Date.now();
  const generatedAt = new Date().toISOString();
  const issues: DiagnosticIssue[] = [];

  const modelResult: ModelValidationResult =
    validateAllPrismaModels(prisma);

  if (!modelResult.valid) {
    issues.push(
      createIssue(
        "PRISMA_MODELS_MISSING",
        "ERROR",
        `Missing delegates: ${modelResult.missingModels.join(", ")}`,
        "prisma-models",
      ),
    );
  }

  let connectionAvailable = false;
  let responseTimeMs: number | null = null;

  if (options.checkConnection ?? true) {
    const connectionStartedAt = Date.now();

    try {
      await prisma.$queryRaw`SELECT 1`;
      connectionAvailable = true;
      responseTimeMs = Date.now() - connectionStartedAt;
    } catch {
      issues.push(
        createIssue(
          "DATABASE_CONNECTION_FAILED",
          "ERROR",
          "The database connection check failed.",
          "postgresql",
        ),
      );
    }
  } else {
    issues.push(
      createIssue(
        "CONNECTION_CHECK_SKIPPED",
        "WARNING",
        "Database connection diagnostics were skipped.",
        "postgresql",
      ),
    );
  }

  let migrationResult: MigrationCheckResult | null = null;

  if (options.checkMigrations ?? true) {
    if (connectionAvailable) {
      migrationResult = await checkDatabaseMigrations({
        verifyConnection: false,
      });

      if (migrationResult.status !== "CURRENT") {
        issues.push(
          createIssue(
            "MIGRATION_STATUS_NOT_CURRENT",
            migrationResult.status === "FAILED"
              ? "ERROR"
              : "WARNING",
            migrationResult.message,
            "prisma-migrations",
          ),
        );
      }
    } else {
      issues.push(
        createIssue(
          "MIGRATION_CHECK_UNAVAILABLE",
          "WARNING",
          "Migration history could not be checked without a healthy connection.",
          "prisma-migrations",
        ),
      );
    }
  }

  const healthy =
    modelResult.valid &&
    connectionAvailable &&
    (
      !(options.checkMigrations ?? true) ||
      migrationResult?.status === "CURRENT"
    );

  return {
    healthy,
    generatedAt,
    durationMs: Date.now() - startedAt,
    connection: {
      available: connectionAvailable,
      responseTimeMs,
    },
    models: {
      valid: modelResult.valid,
      checkedCount: modelResult.checkedCount,
      missingModels: modelResult.missingModels,
    },
    migrations: {
      status: migrationResult?.status ?? "NOT_CHECKED",
      appliedCount: migrationResult?.appliedMigrations ?? 0,
      failedCount: migrationResult?.failedMigrations.length ?? 0,
      pendingCount: migrationResult?.pendingMigrations.length ?? 0,
    },
    issues,
  };
}

/**
 * Formats diagnostics for operational logging.
 *
 * The output intentionally excludes application-level personal data.
 */
export function formatDatabaseDiagnostics(
  result: DatabaseDiagnosticsResult,
): string {
  const lines = [
    "BEAST DATABASE DIAGNOSTICS",
    `Healthy: ${result.healthy}`,
    `Generated: ${result.generatedAt}`,
    `Duration: ${result.durationMs}ms`,
    `Connection: ${result.connection.available ? "AVAILABLE" : "UNAVAILABLE"}`,
    `Response time: ${result.connection.responseTimeMs ?? "N/A"}ms`,
    `Models valid: ${result.models.valid}`,
    `Models checked: ${result.models.checkedCount}`,
    `Missing models: ${result.models.missingModels.length}`,
    `Migration status: ${result.migrations.status}`,
    `Applied migrations: ${result.migrations.appliedCount}`,
    `Failed migrations: ${result.migrations.failedCount}`,
    `Pending migrations: ${result.migrations.pendingCount}`,
  ];

  for (const issue of result.issues) {
    lines.push(
      `[${issue.severity}] ${issue.code} (${issue.component}): ${issue.message}`,
    );
  }

  return lines.join("\n");
}

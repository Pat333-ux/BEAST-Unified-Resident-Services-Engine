
import { prisma } from "./prisma.js";

export type MigrationStatus =
  | "CURRENT"
  | "PENDING"
  | "FAILED"
  | "UNKNOWN";

export interface MigrationRecord {
  migrationName: string;
  finishedAt: Date | null;
  rolledBackAt: Date | null;
  startedAt: Date;
  appliedStepsCount: number;
}

export interface MigrationCheckResult {
  status: MigrationStatus;
  databaseReachable: boolean;
  totalMigrations: number;
  appliedMigrations: number;
  pendingMigrations: string[];
  failedMigrations: string[];
  checkedAt: string;
  message: string;
}

export interface MigrationCheckOptions {
  /**
   * Set false when the caller has already established connectivity.
   */
  verifyConnection?: boolean;
}

function isApplied(record: MigrationRecord): boolean {
  return (
    record.finishedAt !== null &&
    record.rolledBackAt === null
  );
}

function isFailed(record: MigrationRecord): boolean {
  return (
    record.finishedAt === null &&
    record.rolledBackAt === null
  );
}

/**
 * Reads Prisma's migration history.
 *
 * This function does not apply migrations or alter database schema.
 */
export async function checkDatabaseMigrations(
  options: MigrationCheckOptions = {},
): Promise<MigrationCheckResult> {
  const checkedAt = new Date().toISOString();

  try {
    if (options.verifyConnection ?? true) {
      await prisma.$queryRaw`SELECT 1`;
    }

    const records = await prisma.$queryRaw<MigrationRecord[]>`
      SELECT
        migration_name AS "migrationName",
        finished_at AS "finishedAt",
        rolled_back_at AS "rolledBackAt",
        started_at AS "startedAt",
        applied_steps_count AS "appliedStepsCount"
      FROM "_prisma_migrations"
      ORDER BY started_at ASC
    `;

    const applied = records.filter(isApplied);

    const pending = records.filter(
      (record) =>
        record.finishedAt === null &&
        record.rolledBackAt !== null,
    );

    const failed = records.filter(isFailed);

    const pendingMigrations = pending.map(
      (record) => record.migrationName,
    );

    const failedMigrations = failed.map(
      (record) => record.migrationName,
    );

    let status: MigrationStatus = "CURRENT";
    let message = "All recorded migrations are applied.";

    if (failed.length > 0) {
      status = "FAILED";
      message = "One or more migrations have failed.";
    } else if (pending.length > 0) {
      status = "PENDING";
      message = "One or more migrations require attention.";
    }

    return {
      status,
      databaseReachable: true,
      totalMigrations: records.length,
      appliedMigrations: applied.length,
      pendingMigrations,
      failedMigrations,
      checkedAt,
      message,
    };
  } catch (error) {
    return {
      status: "UNKNOWN",
      databaseReachable: false,
      totalMigrations: 0,
      appliedMigrations: 0,
      pendingMigrations: [],
      failedMigrations: [],
      checkedAt,
      message:
        error instanceof Error
          ? `Migration verification failed: ${error.message}`
          : "Migration verification failed due to an unknown error.",
    };
  }
}

/**
 * Throws when the migration check does not report CURRENT.
 *
 * Intended for controlled deployment readiness checks.
 */
export async function assertDatabaseMigrationsCurrent(): Promise<void> {
  const result = await checkDatabaseMigrations();

  if (result.status !== "CURRENT") {
    throw new Error(
      `Database migration status is ${result.status}: ${result.message}`,
    );
  }
}

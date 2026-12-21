
import prisma from "./prisma.js";

/**
 * Database health monitoring for BEAST Unified Resident Services Engine.
 *
 * Provides a lightweight database connectivity check.
 * This module does not expose database credentials, resident information,
 * household information, or query results.
 */

export type DatabaseHealthStatus =
  | "healthy"
  | "unhealthy";

export interface DatabaseHealthResult {
  status: DatabaseHealthStatus;
  checkedAt: string;
  latencyMs: number;
  message: string;
}

export interface DatabaseHealthOptions {
  timeoutMs?: number;
}

/**
 * Runs a database connectivity check with a configurable timeout.
 *
 * A timeout limits how long this health check waits. It does not cancel
 * an underlying database query that has already started.
 */
export async function checkDatabaseHealth(
  options: DatabaseHealthOptions = {},
): Promise<DatabaseHealthResult> {
  const timeoutMs = options.timeoutMs ?? 5000;
  const checkedAt = new Date().toISOString();
  const startedAt = Date.now();

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return {
      status: "unhealthy",
      checkedAt,
      latencyMs: 0,
      message: "Invalid health check timeout configuration.",
    };
  }

  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise<never>((_, reject) => {
        setTimeout(
          () => reject(new Error("Database health check timed out.")),
          timeoutMs,
        );
      }),
    ]);

    return {
      status: "healthy",
      checkedAt,
      latencyMs: Date.now() - startedAt,
      message: "Database connectivity verified.",
    };
  } catch {
    return {
      status: "unhealthy",
      checkedAt,
      latencyMs: Date.now() - startedAt,
      message: "Database connectivity could not be verified.",
    };
  }
}

/**
 * Returns a simple readiness indicator for application startup checks.
 */
export async function isDatabaseReady(): Promise<boolean> {
  const result = await checkDatabaseHealth();

  return result.status === "healthy";
}

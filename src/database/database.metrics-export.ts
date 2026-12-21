
import {
  databaseMetrics,
  type DatabaseMetricsSnapshot,
} from "./database.metrics";

export const DATABASE_METRICS_EXPORT_VERSION = "1.0.0";

export interface DatabaseMetricsExport {
  schemaVersion: string;
  generatedAt: string;
  source: "beast-unified-resident-services-engine";
  metrics: DatabaseMetricsSnapshot;
}

export interface DatabaseMetricsExportOptions {
  generatedAt?: Date;
}

/**
 * Creates a structured export of database performance metrics.
 *
 * The export is intended for operational monitoring and diagnostics.
 * It must not contain resident records, household information,
 * access tokens, credentials, or other personally identifiable data.
 */
export function createDatabaseMetricsExport(
  options: DatabaseMetricsExportOptions = {},
): DatabaseMetricsExport {
  const generatedAt = options.generatedAt ?? new Date();

  if (Number.isNaN(generatedAt.getTime())) {
    throw new Error("Invalid metrics export timestamp.");
  }

  const snapshot = databaseMetrics.snapshot();

  return {
    schemaVersion: DATABASE_METRICS_EXPORT_VERSION,
    generatedAt: generatedAt.toISOString(),
    source: "beast-unified-resident-services-engine",
    metrics: snapshot,
  };
}

/**
 * Converts the metrics export into JSON.
 */
export function serializeDatabaseMetricsExport(
  options: DatabaseMetricsExportOptions = {},
): string {
  return JSON.stringify(createDatabaseMetricsExport(options), null, 2);
}

/**
 * Returns a compact summary suitable for health dashboards.
 */
export function getDatabaseMetricsSummary(): {
  totalOperations: number;
  successfulOperations: number;
  failedOperations: number;
  averageDurationMs: number;
} {
  const snapshot = databaseMetrics.snapshot();

  const samples = snapshot.samples ?? [];

  const totalOperations = samples.length;
  const successfulOperations = samples.filter(
    (sample) => sample.success,
  ).length;
  const failedOperations = totalOperations - successfulOperations;

  const totalDuration = samples.reduce(
    (total, sample) => total + sample.durationMs,
    0,
  );

  return {
    totalOperations,
    successfulOperations,
    failedOperations,
    averageDurationMs:
      totalOperations > 0 ? totalDuration / totalOperations : 0,
  };
}

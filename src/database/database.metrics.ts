
export type DatabaseOperationType =
  | "READ"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "TRANSACTION"
  | "HEALTH_CHECK";

export interface DatabaseMetric {
  operation: DatabaseOperationType;
  durationMs: number;
  successful: boolean;
  recordedAt: number;
}

export interface DatabaseMetricsSnapshot {
  totalOperations: number;
  successfulOperations: number;
  failedOperations: number;
  averageDurationMs: number;
  maximumDurationMs: number;
  minimumDurationMs: number;
  successRate: number;
  operationsByType: Record<DatabaseOperationType, number>;
  generatedAt: string;
}

export interface DatabaseMetricsOptions {
  maxSamples?: number;
}

const DEFAULT_MAX_SAMPLES = 1000;
const MAX_ALLOWED_SAMPLES = 10000;

const OPERATION_TYPES: DatabaseOperationType[] = [
  "READ",
  "CREATE",
  "UPDATE",
  "DELETE",
  "TRANSACTION",
  "HEALTH_CHECK",
];

function createOperationCounts(): Record<DatabaseOperationType, number> {
  return {
    READ: 0,
    CREATE: 0,
    UPDATE: 0,
    DELETE: 0,
    TRANSACTION: 0,
    HEALTH_CHECK: 0,
  };
}

/**
 * Bounded in-memory database metrics collector.
 *
 * Metrics are operational aggregates, not a durable monitoring store.
 */
export class DatabaseMetrics {
  private samples: DatabaseMetric[] = [];

  private readonly maxSamples: number;

  constructor(options: DatabaseMetricsOptions = {}) {
    this.maxSamples = Math.max(
      1,
      Math.min(
        options.maxSamples ?? DEFAULT_MAX_SAMPLES,
        MAX_ALLOWED_SAMPLES,
      ),
    );
  }

  /**
   * Records a database operation.
   *
   * Duration is normalized to a non-negative finite number.
   */
  record(
    operation: DatabaseOperationType,
    durationMs: number,
    successful: boolean,
  ): void {
    if (!OPERATION_TYPES.includes(operation)) {
      throw new Error("Unsupported database operation type.");
    }

    const normalizedDuration =
      Number.isFinite(durationMs)
        ? Math.max(0, durationMs)
        : 0;

    this.samples.push({
      operation,
      durationMs: normalizedDuration,
      successful,
      recordedAt: Date.now(),
    });

    if (this.samples.length > this.maxSamples) {
      this.samples.splice(
        0,
        this.samples.length - this.maxSamples,
      );
    }
  }

  /**
   * Returns aggregate metrics for the retained sample window.
   */
  getSnapshot(): DatabaseMetricsSnapshot {
    const totalOperations = this.samples.length;

    const successfulOperations = this.samples.filter(
      (sample) => sample.successful,
    ).length;

    const failedOperations =
      totalOperations - successfulOperations;

    const durations = this.samples.map(
      (sample) => sample.durationMs,
    );

    const totalDuration = durations.reduce(
      (sum, duration) => sum + duration,
      0,
    );

    const operationsByType = createOperationCounts();

    for (const sample of this.samples) {
      operationsByType[sample.operation] += 1;
    }

    return {
      totalOperations,
      successfulOperations,
      failedOperations,
      averageDurationMs:
        totalOperations > 0
          ? Number((totalDuration / totalOperations).toFixed(2))
          : 0,
      maximumDurationMs:
        durations.length > 0
          ? Math.max(...durations)
          : 0,
      minimumDurationMs:
        durations.length > 0
          ? Math.min(...durations)
          : 0,
      successRate:
        totalOperations > 0
          ? Number(
              ((successfulOperations / totalOperations) * 100).toFixed(2),
            )
          : 100,
      operationsByType,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Clears the retained sample window.
   */
  reset(): void {
    this.samples = [];
  }

  /**
   * Returns the number of currently retained samples.
   */
  getSampleCount(): number {
    return this.samples.length;
  }
}

/**
 * Shared metrics collector for the application process.
 */
export const databaseMetrics = new DatabaseMetrics();

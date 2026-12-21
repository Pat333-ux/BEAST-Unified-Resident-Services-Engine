
import {
  databaseMetrics,
  type DatabaseOperationType,
} from "./database.metrics.js";

export interface DatabaseInstrumentationOptions {
  operation: DatabaseOperationType;
  onSuccess?: (durationMs: number) => void;
  onFailure?: (durationMs: number, error: unknown) => void;
}

export interface DatabaseInstrumentationResult<T> {
  value: T;
  durationMs: number;
}

/**
 * Executes an asynchronous database operation while recording metrics.
 *
 * The original operation result or error is preserved.
 * Error messages and application data are not stored in metrics.
 */
export async function instrumentDatabaseOperation<T>(
  operation: () => Promise<T>,
  options: DatabaseInstrumentationOptions,
): Promise<DatabaseInstrumentationResult<T>> {
  const startedAt = performance.now();

  try {
    const value = await operation();
    const durationMs = Math.max(0, performance.now() - startedAt);

    databaseMetrics.record(
      options.operation,
      durationMs,
      true,
    );

    options.onSuccess?.(durationMs);

    return {
      value,
      durationMs,
    };
  } catch (error) {
    const durationMs = Math.max(0, performance.now() - startedAt);

    databaseMetrics.record(
      options.operation,
      durationMs,
      false,
    );

    options.onFailure?.(durationMs, error);

    throw error;
  }
}

/**
 * Convenience wrapper when the caller only needs the operation result.
 */
export async function measureDatabaseOperation<T>(
  operation: () => Promise<T>,
  operationType: DatabaseOperationType,
): Promise<T> {
  const result = await instrumentDatabaseOperation(
    operation,
    {
      operation: operationType,
    },
  );

  return result.value;
}

/**
 * Measures a database transaction as one aggregate operation.
 *
 * Individual queries inside the transaction are not separately measured
 * unless they are explicitly instrumented by their callers.
 */
export async function instrumentDatabaseTransaction<T>(
  transaction: () => Promise<T>,
): Promise<T> {
  return measureDatabaseOperation(
    transaction,
    "TRANSACTION",
  );
}


import {
  Prisma,
  type PrismaClient,
} from "@prisma/client";

import prisma from "./prisma.js";
import {
  normalizeDatabaseError,
  type DatabaseOperationError,
} from "./database.errors.js";

/**
 * Transaction management for BEAST Unified Resident Services Engine.
 *
 * Provides a consistent mechanism for executing related database
 * operations as one atomic transaction.
 */

export interface DatabaseTransactionOptions {
  maxWaitMs?: number;
  timeoutMs?: number;
  isolationLevel?: Prisma.TransactionIsolationLevel;
}

export interface DatabaseTransactionContext {
  client: Prisma.TransactionClient;
}

/**
 * Executes database operations within a Prisma transaction.
 *
 * If an operation fails, Prisma rolls back the transaction.
 */
export async function executeTransaction<T>(
  operation: (
    context: DatabaseTransactionContext,
  ) => Promise<T>,
  options: DatabaseTransactionOptions = {},
): Promise<T> {
  const maxWait = options.maxWaitMs ?? 5000;
  const timeout = options.timeoutMs ?? 10000;

  try {
    return await prisma.$transaction(
      async (transactionClient) => {
        return operation({
          client: transactionClient,
        });
      },
      {
        maxWait,
        timeout,
        ...(options.isolationLevel
          ? { isolationLevel: options.isolationLevel }
          : {}),
      },
    );
  } catch (error) {
    throw normalizeDatabaseError(
      error,
      "executeTransaction",
      "Database transaction",
    );
  }
}

/**
 * Executes a transaction using serializable isolation.
 *
 * Useful for operations where concurrent changes could otherwise
 * create inconsistent household or benefit records.
 */
export async function executeSerializableTransaction<T>(
  operation: (
    context: DatabaseTransactionContext,
  ) => Promise<T>,
): Promise<T> {
  return executeTransaction(operation, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    maxWaitMs: 5000,
    timeoutMs: 15000,
  });
}

/**
 * Type guard for standardized database operation errors.
 */
export function isDatabaseOperationError(
  error: unknown,
): error is DatabaseOperationError {
  return error instanceof Error &&
    "code" in error &&
    "retryable" in error;
}

/**
 * Exposes the transaction client type for repository implementations.
 */
export type TransactionClient = Prisma.TransactionClient;

/**
 * Exposes the Prisma client type for infrastructure integrations.
 */
export type DatabasePrismaClient = PrismaClient;

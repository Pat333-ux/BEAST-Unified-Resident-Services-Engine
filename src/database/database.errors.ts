
/**
 * Standardized database errors for BEAST Unified Resident Services Engine.
 *
 * Converts low-level database failures into predictable application errors.
 * Avoid exposing raw database messages or sensitive query information
 * to residents or public API responses.
 */

export type DatabaseErrorCode =
  | "DATABASE_CONNECTION_FAILED"
  | "DATABASE_QUERY_FAILED"
  | "DATABASE_RECORD_NOT_FOUND"
  | "DATABASE_UNIQUE_CONSTRAINT"
  | "DATABASE_FOREIGN_KEY_CONSTRAINT"
  | "DATABASE_VALIDATION_FAILED"
  | "DATABASE_TRANSACTION_FAILED"
  | "DATABASE_TIMEOUT"
  | "DATABASE_UNKNOWN_ERROR";

export interface DatabaseErrorDetails {
  code: DatabaseErrorCode;
  operation?: string;
  entity?: string;
  retryable: boolean;
  cause?: unknown;
}

export class DatabaseOperationError extends Error {
  public readonly code: DatabaseErrorCode;
  public readonly operation?: string;
  public readonly entity?: string;
  public readonly retryable: boolean;
  public readonly cause?: unknown;

  constructor(
    message: string,
    details: DatabaseErrorDetails,
  ) {
    super(message);

    this.name = "DatabaseOperationError";
    this.code = details.code;
    this.operation = details.operation;
    this.entity = details.entity;
    this.retryable = details.retryable;
    this.cause = details.cause;

    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class DatabaseConnectionError extends DatabaseOperationError {
  constructor(cause?: unknown) {
    super("The database connection is unavailable.", {
      code: "DATABASE_CONNECTION_FAILED",
      retryable: true,
      cause,
    });

    this.name = "DatabaseConnectionError";
  }
}

export class DatabaseRecordNotFoundError extends DatabaseOperationError {
  constructor(entity: string, operation?: string) {
    super("The requested database record was not found.", {
      code: "DATABASE_RECORD_NOT_FOUND",
      entity,
      operation,
      retryable: false,
    });

    this.name = "DatabaseRecordNotFoundError";
  }
}

export class DatabaseConstraintError extends DatabaseOperationError {
  constructor(
    message: string,
    code:
      | "DATABASE_UNIQUE_CONSTRAINT"
      | "DATABASE_FOREIGN_KEY_CONSTRAINT",
    entity?: string,
    cause?: unknown,
  ) {
    super(message, {
      code,
      entity,
      retryable: false,
      cause,
    });

    this.name = "DatabaseConstraintError";
  }
}

/**
 * Converts an unknown database failure into a standardized error.
 *
 * This intentionally does not expose raw database error messages.
 */
export function normalizeDatabaseError(
  error: unknown,
  operation?: string,
  entity?: string,
): DatabaseOperationError {
  if (error instanceof DatabaseOperationError) {
    return error;
  }

  const prismaError = error as {
    code?: string;
    message?: string;
  } | null;

  switch (prismaError?.code) {
    case "P1001":
    case "P1002":
    case "P1017":
      return new DatabaseConnectionError(error);

    case "P2002":
      return new DatabaseConstraintError(
        "A record with the same unique value already exists.",
        "DATABASE_UNIQUE_CONSTRAINT",
        entity,
        error,
      );

    case "P2003":
      return new DatabaseConstraintError(
        "The requested operation violates a database relationship.",
        "DATABASE_FOREIGN_KEY_CONSTRAINT",
        entity,
        error,
      );

    case "P2025":
      return new DatabaseRecordNotFoundError(
        entity ?? "Database record",
        operation,
      );

    default:
      return new DatabaseOperationError(
        "A database operation could not be completed.",
        {
          code: "DATABASE_UNKNOWN_ERROR",
          operation,
          entity,
          retryable: false,
          cause: error,
        },
      );
  }
}

/**
 * Safe API representation of a database error.
 *
 * Internal causes and database details are deliberately excluded.
 */
export function toSafeDatabaseError(error: unknown): {
  code: DatabaseErrorCode;
  message: string;
  retryable: boolean;
} {
  const normalized = normalizeDatabaseError(error);

  return {
    code: normalized.code,
    message: normalized.message,
    retryable: normalized.retryable,
  };
}

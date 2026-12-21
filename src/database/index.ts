
/**
 * Database infrastructure entry point for BEAST Unified Resident Services
 * Engine.
 *
 * Centralizes exports for Prisma, database types, health monitoring,
 * transaction management, pagination, filters, errors, and constants.
 */

// Shared Prisma client
export {
  prisma,
} from "./prisma.js";

// Database types
export type {
  DatabaseTransaction,
  DatabaseClient,
  ResidentEntity,
  HouseholdEntity,
  HouseholdMemberEntity,
  ResidentWithHouseholds,
  HouseholdWithMembers,
  DatabasePagination,
  DatabaseSortDirection,
  DatabaseOperationMetadata,
  DatabaseId,
  DatabaseJsonValue,
  DatabaseJsonInput,
} from "./database.types.js";

// Database errors
export {
  DatabaseOperationError,
  DatabaseConnectionError,
  DatabaseRecordNotFoundError,
  DatabaseConstraintError,
  normalizeDatabaseError,
  toSafeDatabaseError,
} from "./database.errors.js";

export type {
  DatabaseErrorCode,
  DatabaseErrorDetails,
} from "./database.errors.js";

// Database health
export {
  checkDatabaseHealth,
  isDatabaseReady,
} from "./database.health.js";

export type {
  DatabaseHealthStatus,
  DatabaseHealthResult,
  DatabaseHealthOptions,
} from "./database.health.js";

// Transaction management
export {
  executeTransaction,
  executeSerializableTransaction,
  isDatabaseOperationError,
} from "./database.transaction.js";

export type {
  DatabaseTransactionOptions,
  DatabaseTransactionContext,
  TransactionClient,
  DatabasePrismaClient,
} from "./database.transaction.js";

// Pagination
export {
  buildPaginationOptions,
  buildPaginationMetadata,
  createPaginatedResult,
  buildSortingOptions,
} from "./database.pagination.js";

export type {
  PaginationInput,
  PaginationOptions,
  PaginationMetadata,
  PaginatedResult,
  SortingInput,
  SortingOptions,
} from "./database.pagination.js";

// Filters
export {
  validateDatabaseFilters,
  buildPrismaWhere,
  combineAuthorizedFilters,
} from "./database.filters.js";

export type {
  FilterValue,
  FilterOperator,
  DatabaseFilter,
  FilterDefinition,
  ValidatedFilters,
} from "./database.filters.js";

// Constants
export {
  DATABASE_CONSTANTS,
  DATABASE_SORT_DIRECTIONS,
  DATABASE_HEALTH_STATUSES,
  DATABASE_OPERATIONS,
  DATABASE_ENVIRONMENT_VARIABLES,
  readPositiveInteger,
} from "./database.constants.js";

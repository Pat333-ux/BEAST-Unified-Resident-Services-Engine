
/**
 * BEAST Unified Resident Services Engine
 *
 * Central database module exports.
 *
 * Keep database infrastructure imports centralized here.
 * Do not export secrets, environment values, or private credentials.
 */

// Prisma client
export {
  prisma,
} from "./prisma";

// Database types
export * from "./database.types";

// Database errors
export * from "./database.errors";

// Health checks
export * from "./database.health";

// Transaction utilities
export * from "./database.transaction";

// Pagination utilities
export * from "./database.pagination";

// Filter utilities
export * from "./database.filters";

// Database constants
export * from "./database.constants";

// Model registry
export * from "./database.model-map";

// Model validation
export * from "./database.model-validation";

// Startup and migration checks
export * from "./database.startup";
export * from "./database.migration-check";

// Readiness and lifecycle
export * from "./database.readiness";
export * from "./database.lifecycle";

// Diagnostics
export * from "./database.diagnostics";

// Metrics
export * from "./database.metrics";
export * from "./database.instrumentation";
export * from "./database.metrics-export";
export * from "./database.metrics-policy";

// Configuration
export * from "./database.config";

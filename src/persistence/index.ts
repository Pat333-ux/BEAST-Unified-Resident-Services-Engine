
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Persistence Module Exports
 *
 * Central export point for persistence contracts,
 * repository interfaces, and record types.
 */

// Core repository contracts
export * from "./repository.types.js";

// Resident and household repositories
export * from "./resident.repository.js";
export * from "./household.repository.js";

// Benefits and service coordination
export * from "./benefit.repository.js";
export * from "./referral.repository.js";
export * from "./agency.repository.js";
export * from "./service.repository.js";

// Case management
export * from "./case.repository.js";

// Audit and document management
export * from "./audit-event.repository.js";
export * from "./document.repository.js";

// Resident communication
export * from "./notification.repository.js";

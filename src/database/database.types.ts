
/**
 * Shared database types for BEAST Unified Resident Services Engine.
 *
 * These types provide a common language between persistence contracts,
 * Prisma-backed repositories, and application services.
 */

import type {
  Prisma,
  Resident,
  Household,
  HouseholdMember,
  ResidentStatus,
  HouseholdStatus,
  HouseholdMembershipStatus,
} from "@prisma/client";

/**
 * Prisma transaction client.
 *
 * Use this type when a repository operation must participate
 * in an existing database transaction.
 */
export type DatabaseTransaction = Prisma.TransactionClient;

/**
 * Standard database client interface.
 */
export type DatabaseClient = Prisma.TransactionClient;

/**
 * Resident database entity.
 */
export type ResidentEntity = Resident;

/**
 * Household database entity.
 */
export type HouseholdEntity = Household;

/**
 * Household membership database entity.
 */
export type HouseholdMemberEntity = HouseholdMember;

/**
 * Database enum exports.
 */
export type {
  ResidentStatus,
  HouseholdStatus,
  HouseholdMembershipStatus,
};

/**
 * Resident with household memberships.
 */
export type ResidentWithHouseholds = Prisma.ResidentGetPayload<{
  include: {
    memberships: {
      include: {
        household: true;
      };
    };
  };
}>;

/**
 * Household with its resident memberships.
 */
export type HouseholdWithMembers = Prisma.HouseholdGetPayload<{
  include: {
    memberships: {
      include: {
        resident: true;
      };
    };
  };
}>;

/**
 * Standard pagination parameters.
 */
export interface DatabasePagination {
  skip?: number;
  take?: number;
}

/**
 * Standard sorting direction.
 */
export type DatabaseSortDirection = "asc" | "desc";

/**
 * Database operation result metadata.
 */
export interface DatabaseOperationMetadata {
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Common database identifier.
 */
export type DatabaseId = string;

/**
 * Database JSON value.
 */
export type DatabaseJsonValue = Prisma.JsonValue;

/**
 * Database JSON input value.
 */
export type DatabaseJsonInput = Prisma.InputJsonValue;

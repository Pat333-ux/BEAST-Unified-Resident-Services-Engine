
import {
  Prisma,
  PrismaClient,
  type HouseholdStatus,
} from "@prisma/client";

import type {
  EntityId,
  PaginatedResult,
  QueryOptions,
  CreateOptions,
  UpdateOptions,
  ArchiveOptions,
} from "../repository.types.js";

import type {
  HouseholdRecord,
  CreateHouseholdInput,
  UpdateHouseholdInput,
  HouseholdRepository,
} from "../household.repository.js";

import {
  buildPaginationOptions,
  buildPaginationMetadata,
} from "../../../database/database.pagination.js";

import {
  normalizeDatabaseError,
} from "../../../database/database.errors.js";

/**
 * Prisma-backed household repository.
 *
 * Stores household records and retrieves household membership
 * relationships through the HouseholdMember join model.
 */

type HouseholdDatabaseClient =
  | PrismaClient
  | Prisma.TransactionClient;

const householdInclude = {
  memberships: {
    where: {
      status: "ACTIVE" as const,
    },
    include: {
      resident: true,
    },
    orderBy: {
      createdAt: "asc" as const,
    },
  },
};

type PrismaHousehold = Prisma.HouseholdGetPayload<{
  include: typeof householdInclude;
}>;

export class PrismaHouseholdRepository
  implements HouseholdRepository
{
  constructor(
    private readonly db: HouseholdDatabaseClient,
  ) {}

  /**
   * Converts a Prisma household entity into the repository contract.
   */
  private toRecord(
    record: PrismaHousehold,
  ): HouseholdRecord {
    return {
      id: record.id,
      name: record.name,
      primaryResidentId: record.primaryResidentId,
      memberIds: record.memberships.map(
        (membership) => membership.residentId,
      ),
      status: record.status as HouseholdRecord["status"],
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  /**
   * Retrieves a household by identifier.
   */
  async findById(
    id: EntityId,
  ): Promise<HouseholdRecord | null> {
    try {
      const record = await this.db.household.findUnique({
        where: { id },
        include: householdInclude,
      });

      return record ? this.toRecord(record) : null;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findById",
        "Household",
      );
    }
  }

  /**
   * Retrieves households with bounded pagination.
   */
  async findMany(
    options?: QueryOptions<HouseholdRecord>,
  ): Promise<PaginatedResult<HouseholdRecord>> {
    try {
      const queryOptions = options as
        | {
            pagination?: {
              page?: number;
              pageSize?: number;
            };
            filters?: Partial<HouseholdRecord>;
          }
        | undefined;

      const pagination = buildPaginationOptions({
        page: queryOptions?.pagination?.page,
        pageSize: queryOptions?.pagination?.pageSize,
      });

      const filters = queryOptions?.filters ?? {};

      const where: Prisma.HouseholdWhereInput = {
        ...(filters.status
          ? {
              status: filters.status as HouseholdStatus,
            }
          : {}),
        ...(filters.name
          ? {
              name: {
                contains: filters.name,
                mode: "insensitive",
              },
            }
          : {}),
        ...(filters.primaryResidentId
          ? {
              primaryResidentId: filters.primaryResidentId,
            }
          : {}),
      };

      const [records, totalRecords] = await this.db.$transaction([
        this.db.household.findMany({
          where,
          include: householdInclude,
          skip: pagination.skip,
          take: pagination.take,
          orderBy: {
            name: "asc",
          },
        }),
        this.db.household.count({ where }),
      ]);

      return {
        data: records.map((record) => this.toRecord(record)),
        pagination: buildPaginationMetadata(
          totalRecords,
          pagination,
        ),
      };
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findMany",
        "Household",
      );
    }
  }

  /**
   * Creates a household and its initial membership records atomically.
   */
  async create(
    input: CreateHouseholdInput,
    _options: CreateOptions,
  ): Promise<HouseholdRecord> {
    try {
      return await this.db.$transaction(async (transaction) => {
        const {
          memberIds,
          ...householdInput
        } = input;

        const uniqueMemberIds = [
          ...new Set(memberIds ?? []),
        ];

        const allMemberIds = [
          ...new Set([
            ...uniqueMemberIds,
            householdInput.primaryResidentId,
          ]),
        ];

        const record = await transaction.household.create({
          data: {
            name: householdInput.name,
            primaryResidentId:
              householdInput.primaryResidentId,
            status: "ACTIVE",
          },
        });

        if (allMemberIds.length > 0) {
          await transaction.householdMember.createMany({
            data: allMemberIds.map((residentId) => ({
              householdId: record.id,
              residentId,
              status: "ACTIVE",
            })),
          });
        }

        const refreshed = await transaction.household.findUniqueOrThrow({
          where: { id: record.id },
          include: householdInclude,
        });

        return this.toRecord(refreshed);
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "create",
        "Household",
      );
    }
  }

  /**
   * Updates household information.
   *
   * Membership replacement is performed in the same transaction
   * as the household update.
   */
  async update(
    id: EntityId,
    input: UpdateHouseholdInput,
    _options: UpdateOptions,
  ): Promise<HouseholdRecord | null> {
    try {
      const existing = await this.db.household.findUnique({
        where: { id },
      });

      if (!existing) {
        return null;
      }

      const {
        memberIds,
        ...householdInput
      } = input;

      return await this.db.$transaction(async (transaction) => {
        await transaction.household.update({
          where: { id },
          data: {
            ...householdInput,
          },
        });

        if (memberIds !== undefined) {
          const uniqueMemberIds = [
            ...new Set([
              ...memberIds,
              householdInput.primaryResidentId ??
                existing.primaryResidentId,
            ]),
          ];

          await transaction.householdMember.updateMany({
            where: {
              householdId: id,
              status: "ACTIVE",
            },
            data: {
              status: "INACTIVE",
            },
          });

          if (uniqueMemberIds.length > 0) {
            await transaction.householdMember.createMany({
              data: uniqueMemberIds.map((residentId) => ({
                householdId: id,
                residentId,
                status: "ACTIVE",
              })),
            });
          }
        }

        const refreshed = await transaction.household.findUniqueOrThrow({
          where: { id },
          include: householdInclude,
        });

        return this.toRecord(refreshed);
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "update",
        "Household",
      );
    }
  }

  /**
   * Archives a household without physically deleting its record.
   */
  async archive(
    id: EntityId,
    _options: ArchiveOptions,
  ): Promise<void> {
    try {
      await this.db.household.update({
        where: { id },
        data: {
          status: "ARCHIVED",
        },
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "archive",
        "Household",
      );
    }
  }

  /**
   * Checks whether a household exists.
   */
  async exists(id: EntityId): Promise<boolean> {
    try {
      const count = await this.db.household.count({
        where: { id },
      });

      return count > 0;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "exists",
        "Household",
      );
    }
  }

  /**
   * Retrieves households containing a resident.
   */
  async findByResidentId(
    residentId: EntityId,
  ): Promise<HouseholdRecord[]> {
    try {
      const records = await this.db.household.findMany({
        where: {
          memberships: {
            some: {
              residentId,
              status: "ACTIVE",
            },
          },
        },
        include: householdInclude,
        orderBy: {
          name: "asc",
        },
      });

      return records.map((record) => this.toRecord(record));
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findByResidentId",
        "Household",
      );
    }
  }

  /**
   * Adds a resident to an existing household.
   */
  async addMember(
    householdId: EntityId,
    residentId: EntityId,
  ): Promise<HouseholdRecord> {
    try {
      return await this.db.$transaction(async (transaction) => {
        const household = await transaction.household.findUnique({
          where: { id: householdId },
        });

        if (!household) {
          throw new Error("Household not found.");
        }

        const resident = await transaction.resident.findUnique({
          where: { id: residentId },
        });

        if (!resident) {
          throw new Error("Resident not found.");
        }

        await transaction.householdMember.upsert({
          where: {
            householdId_residentId: {
              householdId,
              residentId,
            },
          },
          create: {
            householdId,
            residentId,
            status: "ACTIVE",
          },
          update: {
            status: "ACTIVE",
          },
        });

        const refreshed = await transaction.household.findUniqueOrThrow({
          where: { id: householdId },
          include: householdInclude,
        });

        return this.toRecord(refreshed);
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "addMember",
        "Household",
      );
    }
  }

  /**
   * Deactivates a resident's membership without deleting its history.
   */
  async removeMember(
    householdId: EntityId,
    residentId: EntityId,
  ): Promise<HouseholdRecord> {
    try {
      return await this.db.$transaction(async (transaction) => {
        const household = await transaction.household.findUnique({
          where: { id: householdId },
        });

        if (!household) {
          throw new Error("Household not found.");
        }

        if (household.primaryResidentId === residentId) {
          throw new Error(
            "The primary resident must be reassigned before removal.",
          );
        }

        await transaction.householdMember.updateMany({
          where: {
            householdId,
            residentId,
            status: "ACTIVE",
          },
          data: {
            status: "INACTIVE",
          },
        });

        const refreshed = await transaction.household.findUniqueOrThrow({
          where: { id: householdId },
          include: householdInclude,
        });

        return this.toRecord(refreshed);
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "removeMember",
        "Household",
      );
    }
  }
}


import {
  Prisma,
  PrismaClient,
  type ResidentStatus,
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
  ResidentRecord,
  CreateResidentInput,
  UpdateResidentInput,
  ResidentSearchOptions,
  ResidentRepository,
} from "../resident.repository.js";

import {
  buildPaginationOptions,
  buildPaginationMetadata,
} from "../../../database/database.pagination.js";

import {
  normalizeDatabaseError,
} from "../../../database/database.errors.js";

/**
 * Prisma-backed resident repository.
 *
 * Implements resident persistence operations using PostgreSQL through
 * Prisma while preserving the database-independent repository contract.
 *
 * Household relationships are resolved through HouseholdMember records.
 */

type ResidentDatabaseClient =
  | PrismaClient
  | Prisma.TransactionClient;

const residentInclude = {
  memberships: {
    where: {
      status: "ACTIVE" as const,
    },
    orderBy: {
      createdAt: "asc" as const,
    },
    take: 1,
  },
};

type PrismaResident = Prisma.ResidentGetPayload<{
  include: typeof residentInclude;
}>;

export class PrismaResidentRepository
  implements ResidentRepository
{
  constructor(
    private readonly db: ResidentDatabaseClient,
  ) {}

  /**
   * Maps a Prisma resident record into the public repository contract.
   */
  private toRecord(record: PrismaResident): ResidentRecord {
    return {
      id: record.id,
      firstName: record.firstName,
      lastName: record.lastName,
      preferredName: record.preferredName ?? undefined,
      email: record.email ?? undefined,
      phone: record.phone ?? undefined,
      dateOfBirth: record.dateOfBirth ?? undefined,
      preferredLanguage: record.preferredLanguage ?? undefined,
      accessibilityRequirements:
        record.accessibilityRequirements ?? undefined,
      householdId: record.memberships[0]?.householdId,
      status: record.status as ResidentRecord["status"],
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  /**
   * Finds one resident by its identifier.
   */
  async findById(
    id: EntityId,
  ): Promise<ResidentRecord | null> {
    try {
      const record = await this.db.resident.findUnique({
        where: { id },
        include: residentInclude,
      });

      return record ? this.toRecord(record) : null;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findById",
        "Resident",
      );
    }
  }

  /**
   * Retrieves a paginated collection of residents.
   */
  async findMany(
    options?: QueryOptions<ResidentRecord>,
  ): Promise<PaginatedResult<ResidentRecord>> {
    try {
      const queryOptions = options as
        | {
            pagination?: {
              page?: number;
              pageSize?: number;
            };
            filters?: Partial<ResidentRecord>;
          }
        | undefined;

      const pagination = buildPaginationOptions({
        page: queryOptions?.pagination?.page,
        pageSize: queryOptions?.pagination?.pageSize,
      });

      const filters = queryOptions?.filters ?? {};

      const where: Prisma.ResidentWhereInput = {
        ...(filters.status
          ? { status: filters.status as ResidentStatus }
          : {}),
        ...(filters.email
          ? { email: filters.email }
          : {}),
        ...(filters.firstName
          ? { firstName: { contains: filters.firstName, mode: "insensitive" } }
          : {}),
        ...(filters.lastName
          ? { lastName: { contains: filters.lastName, mode: "insensitive" } }
          : {}),
      };

      const [records, totalRecords] = await this.db.$transaction([
        this.db.resident.findMany({
          where,
          include: residentInclude,
          skip: pagination.skip,
          take: pagination.take,
          orderBy: [
            { lastName: "asc" },
            { firstName: "asc" },
          ],
        }),
        this.db.resident.count({ where }),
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
        "Resident",
      );
    }
  }

  /**
   * Creates a resident.
   *
   * When a household identifier is provided, an active household
   * membership is created in the same transaction.
   */
  async create(
    input: CreateResidentInput,
    _options: CreateOptions,
  ): Promise<ResidentRecord> {
    try {
      return await this.db.$transaction(async (transaction) => {
        const {
          householdId,
          ...residentInput
        } = input;

        const record = await transaction.resident.create({
          data: {
            firstName: residentInput.firstName,
            lastName: residentInput.lastName,
            preferredName: residentInput.preferredName,
            email: residentInput.email,
            phone: residentInput.phone,
            dateOfBirth: residentInput.dateOfBirth,
            preferredLanguage: residentInput.preferredLanguage,
            accessibilityRequirements:
              residentInput.accessibilityRequirements,
            status: "ACTIVE",
          },
          include: residentInclude,
        });

        if (householdId) {
          await transaction.householdMember.create({
            data: {
              residentId: record.id,
              householdId,
              status: "ACTIVE",
            },
          });
        }

        const refreshed = await transaction.resident.findUniqueOrThrow({
          where: { id: record.id },
          include: residentInclude,
        });

        return this.toRecord(refreshed);
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "create",
        "Resident",
      );
    }
  }

  /**
   * Updates an existing resident.
   */
  async update(
    id: EntityId,
    input: UpdateResidentInput,
    _options: UpdateOptions,
  ): Promise<ResidentRecord | null> {
    try {
      const existing = await this.db.resident.findUnique({
        where: { id },
      });

      if (!existing) {
        return null;
      }

      const {
        householdId,
        ...residentInput
      } = input;

      return await this.db.$transaction(async (transaction) => {
        await transaction.resident.update({
          where: { id },
          data: {
            ...residentInput,
          },
        });

        if (householdId !== undefined) {
          await transaction.householdMember.updateMany({
            where: {
              residentId: id,
              status: "ACTIVE",
            },
            data: {
              status: "INACTIVE",
            },
          });

          if (householdId) {
            await transaction.householdMember.create({
              data: {
                residentId: id,
                householdId,
                status: "ACTIVE",
              },
            });
          }
        }

        const refreshed = await transaction.resident.findUniqueOrThrow({
          where: { id },
          include: residentInclude,
        });

        return this.toRecord(refreshed);
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "update",
        "Resident",
      );
    }
  }

  /**
   * Archives a resident instead of physically deleting the record.
   */
  async archive(
    id: EntityId,
    _options: ArchiveOptions,
  ): Promise<void> {
    try {
      await this.db.resident.update({
        where: { id },
        data: {
          status: "ARCHIVED",
        },
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "archive",
        "Resident",
      );
    }
  }

  /**
   * Checks whether a resident exists.
   */
  async exists(id: EntityId): Promise<boolean> {
    try {
      const count = await this.db.resident.count({
        where: { id },
      });

      return count > 0;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "exists",
        "Resident",
      );
    }
  }

  /**
   * Finds a resident by email address.
   */
  async findByEmail(
    email: string,
  ): Promise<ResidentRecord | null> {
    try {
      const record = await this.db.resident.findFirst({
        where: {
          email: {
            equals: email,
            mode: "insensitive",
          },
        },
        include: residentInclude,
      });

      return record ? this.toRecord(record) : null;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findByEmail",
        "Resident",
      );
    }
  }

  /**
   * Finds a resident by phone number.
   */
  async findByPhone(
    phone: string,
  ): Promise<ResidentRecord | null> {
    try {
      const record = await this.db.resident.findFirst({
        where: { phone },
        include: residentInclude,
      });

      return record ? this.toRecord(record) : null;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findByPhone",
        "Resident",
      );
    }
  }

  /**
   * Retrieves residents with an active membership in a household.
   */
  async findByHouseholdId(
    householdId: EntityId,
  ): Promise<ResidentRecord[]> {
    try {
      const records = await this.db.resident.findMany({
        where: {
          memberships: {
            some: {
              householdId,
              status: "ACTIVE",
            },
          },
        },
        include: residentInclude,
        orderBy: [
          { lastName: "asc" },
          { firstName: "asc" },
        ],
      });

      return records.map((record) => this.toRecord(record));
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findByHouseholdId",
        "Resident",
      );
    }
  }

  /**
   * Searches residents using approved search fields.
   */
  async searchResidents(
    options: ResidentSearchOptions,
  ): Promise<PaginatedResult<ResidentRecord>> {
    try {
      const pagination = buildPaginationOptions({
        page: options.pagination?.page,
        pageSize: options.pagination?.pageSize,
      });

      const where: Prisma.ResidentWhereInput = {
        ...(options.status
          ? { status: options.status as ResidentStatus }
          : {}),
        ...(options.email
          ? {
              email: {
                contains: options.email,
                mode: "insensitive",
              },
            }
          : {}),
        ...(options.phone
          ? { phone: { contains: options.phone } }
          : {}),
        ...(options.householdId
          ? {
              memberships: {
                some: {
                  householdId: options.householdId,
                  status: "ACTIVE",
                },
              },
            }
          : {}),
        ...(options.name
          ? {
              OR: [
                {
                  firstName: {
                    contains: options.name,
                    mode: "insensitive",
                  },
                },
                {
                  lastName: {
                    contains: options.name,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),
      };

      const [records, totalRecords] = await this.db.$transaction([
        this.db.resident.findMany({
          where,
          include: residentInclude,
          skip: pagination.skip,
          take: pagination.take,
          orderBy: [
            { lastName: "asc" },
            { firstName: "asc" },
          ],
        }),
        this.db.resident.count({ where }),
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
        "searchResidents",
        "Resident",
      );
    }
  }

  /**
   * Updates a resident's lifecycle status.
   */
  async updateResidentStatus(
    residentId: EntityId,
    status: ResidentRecord["status"],
    _actorId: EntityId,
  ): Promise<ResidentRecord> {
    try {
      const record = await this.db.resident.update({
        where: { id: residentId },
        data: {
          status: status as ResidentStatus,
        },
        include: residentInclude,
      });

      return this.toRecord(record);
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "updateResidentStatus",
        "Resident",
      );
    }
  }

  /**
   * Retrieves active residents.
   */
  async getActiveResidents(
    options?: QueryOptions<ResidentRecord>,
  ): Promise<PaginatedResult<ResidentRecord>> {
    return this.findMany({
      ...options,
      filters: {
        ...options?.filters,
        status: "ACTIVE",
      },
    });
  }
}

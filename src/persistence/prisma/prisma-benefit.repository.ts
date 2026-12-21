
import {
  Prisma,
  PrismaClient,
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
  BenefitRecord,
  CreateBenefitInput,
  UpdateBenefitInput,
  BenefitRepository,
} from "../benefit.repository.js";

import {
  buildPaginationOptions,
  buildPaginationMetadata,
} from "../../../database/database.pagination.js";

import {
  normalizeDatabaseError,
} from "../../../database/database.errors.js";

/**
 * Prisma-backed benefit repository.
 *
 * Intended to persist benefit program records and resident benefit
 * applications after the corresponding Prisma models are introduced.
 *
 * This adapter does not determine eligibility or submit applications
 * to government agencies.
 */

type BenefitDatabaseClient =
  | PrismaClient
  | Prisma.TransactionClient;

/**
 * Benefit model integration boundary.
 *
 * The actual Prisma model and field names must be aligned with the
 * completed benefit schema before this adapter is enabled.
 */
export class PrismaBenefitRepository
  implements BenefitRepository
{
  constructor(
    private readonly db: BenefitDatabaseClient,
  ) {}

  /**
   * Retrieves one benefit record.
   */
  async findById(
    id: EntityId,
  ): Promise<BenefitRecord | null> {
    try {
      const model = this.getBenefitModel();

      const record = await model.findUnique({
        where: { id },
      });

      return record as BenefitRecord | null;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findById",
        "Benefit",
      );
    }
  }

  /**
   * Retrieves paginated benefit records.
   */
  async findMany(
    options?: QueryOptions<BenefitRecord>,
  ): Promise<PaginatedResult<BenefitRecord>> {
    try {
      const queryOptions = options as
        | {
            pagination?: {
              page?: number;
              pageSize?: number;
            };
          }
        | undefined;

      const pagination = buildPaginationOptions({
        page: queryOptions?.pagination?.page,
        pageSize: queryOptions?.pagination?.pageSize,
      });

      const model = this.getBenefitModel();

      const [records, totalRecords] = await Promise.all([
        model.findMany({
          skip: pagination.skip,
          take: pagination.take,
          orderBy: {
            createdAt: "desc",
          },
        }),
        model.count(),
      ]);

      return {
        data: records as BenefitRecord[],
        pagination: buildPaginationMetadata(
          totalRecords,
          pagination,
        ),
      };
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findMany",
        "Benefit",
      );
    }
  }

  /**
   * Creates a benefit record.
   */
  async create(
    input: CreateBenefitInput,
    _options: CreateOptions,
  ): Promise<BenefitRecord> {
    try {
      const model = this.getBenefitModel();

      const record = await model.create({
        data: input,
      });

      return record as BenefitRecord;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "create",
        "Benefit",
      );
    }
  }

  /**
   * Updates an existing benefit record.
   */
  async update(
    id: EntityId,
    input: UpdateBenefitInput,
    _options: UpdateOptions,
  ): Promise<BenefitRecord | null> {
    try {
      const model = this.getBenefitModel();

      const existing = await model.findUnique({
        where: { id },
      });

      if (!existing) {
        return null;
      }

      const record = await model.update({
        where: { id },
        data: input,
      });

      return record as BenefitRecord;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "update",
        "Benefit",
      );
    }
  }

  /**
   * Archives a benefit record when the schema supports archivedAt.
   */
  async archive(
    id: EntityId,
    _options: ArchiveOptions,
  ): Promise<void> {
    try {
      const model = this.getBenefitModel();

      await model.update({
        where: { id },
        data: {
          archivedAt: new Date(),
        },
      });
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "archive",
        "Benefit",
      );
    }
  }

  /**
   * Checks whether a benefit record exists.
   */
  async exists(id: EntityId): Promise<boolean> {
    try {
      const model = this.getBenefitModel();

      const count = await model.count({
        where: { id },
      });

      return count > 0;
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "exists",
        "Benefit",
      );
    }
  }

  /**
   * Retrieves benefits associated with a resident.
   */
  async findByResidentId(
    residentId: EntityId,
  ): Promise<BenefitRecord[]> {
    try {
      const model = this.getBenefitModel();

      const records = await model.findMany({
        where: {
          residentId,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return records as BenefitRecord[];
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findByResidentId",
        "Benefit",
      );
    }
  }

  /**
   * Retrieves benefits associated with a household.
   */
  async findByHouseholdId(
    householdId: EntityId,
  ): Promise<BenefitRecord[]> {
    try {
      const model = this.getBenefitModel();

      const records = await model.findMany({
        where: {
          householdId,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return records as BenefitRecord[];
    } catch (error) {
      throw normalizeDatabaseError(
        error,
        "findByHouseholdId",
        "Benefit",
      );
    }
  }

  /**
   * Provides a temporary model boundary until the Benefit Prisma model
   * is added to prisma/schema.prisma.
   *
   * This intentionally fails closed instead of silently returning
   * fabricated or empty benefit records.
   */
  private getBenefitModel(): {
    findUnique: (args: unknown) => Promise<unknown>;
    findMany: (args: unknown) => Promise<unknown[]>;
    create: (args: unknown) => Promise<unknown>;
    update: (args: unknown) => Promise<unknown>;
    count: (args?: unknown) => Promise<number>;
  } {
    const client = this.db as unknown as {
      benefit?: unknown;
    };

    if (!client.benefit) {
      throw new Error(
        "Benefit Prisma model is not configured. " +
        "Add the Benefit model to prisma/schema.prisma " +
        "before enabling this repository.",
      );
    }

    return client.benefit as ReturnType<
      PrismaBenefitRepository["getBenefitModel"]
    >;
  }
}

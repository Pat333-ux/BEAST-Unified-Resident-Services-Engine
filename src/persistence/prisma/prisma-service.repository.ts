
import type { PrismaClient } from "@prisma/client";

import type {
  EntityId,
  PaginatedResult,
} from "../repository.types.js";

import type {
  ServiceRecord,
  ServiceRepository,
  ServiceSearchOptions,
  ServiceStatus,
} from "../service.repository.js";

interface ServiceModelBoundary {
  findUnique(args: Record<string, unknown>): Promise<unknown>;
  findMany(args: Record<string, unknown>): Promise<unknown[]>;
  create(args: Record<string, unknown>): Promise<unknown>;
  update(args: Record<string, unknown>): Promise<unknown>;
  count(args: Record<string, unknown>): Promise<number>;
}

function getServiceModel(
  prisma: PrismaClient,
): ServiceModelBoundary {
  const model = (
    prisma as unknown as Record<string, unknown>
  ).service;

  if (!model || typeof model !== "object") {
    throw new Error(
      "Service Prisma model is unavailable. Add the Service model to prisma/schema.prisma and regenerate Prisma Client.",
    );
  }

  return model as ServiceModelBoundary;
}

function asServiceRecord(value: unknown): ServiceRecord {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid service record returned by database.");
  }

  const record = value as Partial<ServiceRecord>;

  if (
    typeof record.id !== "string" ||
    typeof record.agencyId !== "string" ||
    typeof record.name !== "string" ||
    typeof record.status !== "string" ||
    !(record.createdAt instanceof Date) ||
    !(record.updatedAt instanceof Date)
  ) {
    throw new Error(
      "Service database record does not match the ServiceRecord contract.",
    );
  }

  return record as ServiceRecord;
}

function paginationFor(
  options: ServiceSearchOptions,
): { page: number; pageSize: number } {
  const values = options as ServiceSearchOptions & {
    page?: number;
    pageSize?: number;
  };

  return {
    page: Math.max(1, values.page ?? 1),
    pageSize: Math.min(
      100,
      Math.max(1, values.pageSize ?? 20),
    ),
  };
}

type ServiceSearchFilters = ServiceSearchOptions & {
  query?: string;
  agencyId?: EntityId;
  category?: string;
  status?: ServiceStatus;
  region?: string;
  householdType?: string;
};

export class PrismaServiceRepository
  implements Pick<
    ServiceRepository,
    | "findByAgencyId"
    | "findByCategory"
    | "findActiveServices"
    | "searchServices"
    | "updateServiceStatus"
  >
{
  constructor(private readonly prisma: PrismaClient) {}

  async findByAgencyId(
    agencyId: EntityId,
  ): Promise<ServiceRecord[]> {
    const model = getServiceModel(this.prisma);

    const records = await model.findMany({
      where: {
        agencyId,
        archivedAt: null,
      },
      orderBy: { name: "asc" },
    });

    return records.map(asServiceRecord);
  }

  async findByCategory(
    category: string,
  ): Promise<ServiceRecord[]> {
    const model = getServiceModel(this.prisma);

    const records = await model.findMany({
      where: {
        category,
        status: "ACTIVE",
        archivedAt: null,
      },
      orderBy: { name: "asc" },
    });

    return records.map(asServiceRecord);
  }

  async findActiveServices(): Promise<ServiceRecord[]> {
    const model = getServiceModel(this.prisma);

    const records = await model.findMany({
      where: {
        status: "ACTIVE",
        archivedAt: null,
      },
      orderBy: [
        { agencyId: "asc" },
        { name: "asc" },
      ],
    });

    return records.map(asServiceRecord);
  }

  async searchServices(
    options: ServiceSearchOptions,
  ): Promise<PaginatedResult<ServiceRecord>> {
    const model = getServiceModel(this.prisma);
    const filters = options as ServiceSearchFilters;
    const pagination = paginationFor(options);

    const where: Record<string, unknown> = {
      archivedAt: null,
    };

    if (filters.query?.trim()) {
      where.OR = [
        {
          name: {
            contains: filters.query.trim(),
            mode: "insensitive",
          },
        },
        {
          description: {
            contains: filters.query.trim(),
            mode: "insensitive",
          },
        },
      ];
    }

    if (filters.agencyId) {
      where.agencyId = filters.agencyId;
    }

    if (filters.category) {
      where.category = filters.category;
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.region) {
      where.supportedRegions = {
        has: filters.region,
      };
    }

    if (filters.householdType) {
      where.supportedHouseholdTypes = {
        has: filters.householdType,
      };
    }

    const [records, total] = await Promise.all([
      model.findMany({
        where,
        orderBy: { name: "asc" },
        skip:
          (pagination.page - 1) *
          pagination.pageSize,
        take: pagination.pageSize,
      }),
      model.count({ where }),
    ]);

    return {
      data: records.map(asServiceRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async updateServiceStatus(
    serviceId: EntityId,
    status: ServiceStatus,
    actorId: string,
  ): Promise<ServiceRecord> {
    const model = getServiceModel(this.prisma);

    if (!actorId.trim()) {
      throw new Error(
        "An actor ID is required to update service status.",
      );
    }

    const existing = await model.findUnique({
      where: {
        id: serviceId,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Service not found: ${serviceId}`);
    }

    const result = await model.update({
      where: { id: serviceId },
      data: {
        status,
        updatedAt: new Date(),
      },
    });

    return asServiceRecord(result);
  }
}

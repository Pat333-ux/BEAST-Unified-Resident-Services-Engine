
import type { PrismaClient } from "@prisma/client";

import type {
  EntityId,
  PaginatedResult,
} from "../repository.types.js";

import type {
  AgencyRecord,
  AgencyRepository,
  AgencySearchOptions,
  AgencyStatus,
} from "../agency.repository.js";

/**
 * Temporary structural boundary.
 *
 * The current starter Prisma schema does not yet define an Agency model.
 * Replace this interface with the generated Prisma Agency model after
 * the model and its relations are added to schema.prisma.
 */
interface AgencyModelBoundary {
  findUnique(args: Record<string, unknown>): Promise<unknown>;
  findFirst(args: Record<string, unknown>): Promise<unknown>;
  findMany(args: Record<string, unknown>): Promise<unknown[]>;
  create(args: Record<string, unknown>): Promise<unknown>;
  update(args: Record<string, unknown>): Promise<unknown>;
  count(args: Record<string, unknown>): Promise<number>;
}

function getAgencyModel(
  prisma: PrismaClient,
): AgencyModelBoundary {
  const model = (
    prisma as unknown as Record<string, unknown>
  ).agency;

  if (!model || typeof model !== "object") {
    throw new Error(
      "Agency Prisma model is unavailable. Add the Agency model to prisma/schema.prisma and regenerate Prisma Client.",
    );
  }

  return model as AgencyModelBoundary;
}

function asAgencyRecord(value: unknown): AgencyRecord {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid agency record returned by database.");
  }

  const record = value as Partial<AgencyRecord>;

  if (
    typeof record.id !== "string" ||
    typeof record.name !== "string" ||
    typeof record.status !== "string" ||
    !Array.isArray(record.serviceCategories) ||
    !Array.isArray(record.supportedRegions) ||
    !(record.createdAt instanceof Date) ||
    !(record.updatedAt instanceof Date)
  ) {
    throw new Error(
      "Agency database record does not match the AgencyRecord contract.",
    );
  }

  return record as AgencyRecord;
}

function normalizeSearchOptions(
  options: AgencySearchOptions,
): {
  page: number;
  pageSize: number;
} {
  const candidate = options as AgencySearchOptions & {
    page?: number;
    pageSize?: number;
  };

  return {
    page: Math.max(1, candidate.page ?? 1),
    pageSize: Math.min(
      100,
      Math.max(1, candidate.pageSize ?? 20),
    ),
  };
}

/**
 * Prisma-backed agency repository.
 *
 * This implementation covers the agency-specific methods declared
 * in AgencyRepository. The shared CRUD contract must also be reconciled
 * with the final Repository base interface before full integration.
 */
export class PrismaAgencyRepository
  implements Pick<
    AgencyRepository,
    | "findByName"
    | "findActiveAgencies"
    | "findVerifiedAgencies"
    | "findByServiceCategory"
    | "findByRegion"
    | "searchAgencies"
    | "updateAgencyStatus"
    | "updateVerificationStatus"
  >
{
  constructor(private readonly prisma: PrismaClient) {}

  async findByName(
    name: string,
  ): Promise<AgencyRecord[]> {
    const model = getAgencyModel(this.prisma);

    const records = await model.findMany({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
      },
      orderBy: { name: "asc" },
    });

    return records.map(asAgencyRecord);
  }

  async findActiveAgencies(): Promise<AgencyRecord[]> {
    const model = getAgencyModel(this.prisma);

    const records = await model.findMany({
      where: {
        status: "ACTIVE",
      },
      orderBy: { name: "asc" },
    });

    return records.map(asAgencyRecord);
  }

  async findVerifiedAgencies(): Promise<AgencyRecord[]> {
    const model = getAgencyModel(this.prisma);

    const records = await model.findMany({
      where: {
        verificationStatus: "VERIFIED",
        status: "ACTIVE",
      },
      orderBy: { name: "asc" },
    });

    return records.map(asAgencyRecord);
  }

  async findByServiceCategory(
    category: string,
  ): Promise<AgencyRecord[]> {
    const model = getAgencyModel(this.prisma);

    const records = await model.findMany({
      where: {
        serviceCategories: {
          has: category,
        },
        status: "ACTIVE",
      },
      orderBy: { name: "asc" },
    });

    return records.map(asAgencyRecord);
  }

  async findByRegion(
    region: string,
  ): Promise<AgencyRecord[]> {
    const model = getAgencyModel(this.prisma);

    const records = await model.findMany({
      where: {
        supportedRegions: {
          has: region,
        },
        status: "ACTIVE",
      },
      orderBy: { name: "asc" },
    });

    return records.map(asAgencyRecord);
  }

  async searchAgencies(
    options: AgencySearchOptions,
  ): Promise<PaginatedResult<AgencyRecord>> {
    const model = getAgencyModel(this.prisma);
    const pagination = normalizeSearchOptions(options);

    const search = options as AgencySearchOptions & {
      query?: string;
      type?: string;
      status?: AgencyStatus;
      serviceCategory?: string;
      region?: string;
      acceptsReferrals?: boolean;
    };

    const where: Record<string, unknown> = {};

    if (search.query?.trim()) {
      where.OR = [
        {
          name: {
            contains: search.query.trim(),
            mode: "insensitive",
          },
        },
        {
          description: {
            contains: search.query.trim(),
            mode: "insensitive",
          },
        },
      ];
    }

    if (search.type) {
      where.type = search.type;
    }

    if (search.status) {
      where.status = search.status;
    }

    if (search.serviceCategory) {
      where.serviceCategories = {
        has: search.serviceCategory,
      };
    }

    if (search.region) {
      where.supportedRegions = {
        has: search.region,
      };
    }

    if (search.acceptsReferrals !== undefined) {
      where.acceptsReferrals = search.acceptsReferrals;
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
      data: records.map(asAgencyRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async updateAgencyStatus(
    agencyId: EntityId,
    status: AgencyStatus,
    actorId: string,
  ): Promise<AgencyRecord> {
    const model = getAgencyModel(this.prisma);

    if (!actorId.trim()) {
      throw new Error(
        "An actor ID is required to update agency status.",
      );
    }

    const existing = await model.findUnique({
      where: { id: agencyId },
    });

    if (!existing) {
      throw new Error(`Agency not found: ${agencyId}`);
    }

    const result = await model.update({
      where: { id: agencyId },
      data: {
        status,
        updatedAt: new Date(),
      },
    });

    return asAgencyRecord(result);
  }

  async updateVerificationStatus(
    agencyId: EntityId,
    status: AgencyRecord["verificationStatus"],
    actorId: string,
  ): Promise<AgencyRecord> {
    const model = getAgencyModel(this.prisma);

    if (!actorId.trim()) {
      throw new Error(
        "An actor ID is required to update verification status.",
      );
    }

    const existing = await model.findUnique({
      where: { id: agencyId },
    });

    if (!existing) {
      throw new Error(`Agency not found: ${agencyId}`);
    }

    const result = await model.update({
      where: { id: agencyId },
      data: {
        verificationStatus: status,
        verifiedAt:
          status === "VERIFIED"
            ? new Date()
            : null,
        updatedAt: new Date(),
      },
    });

    return asAgencyRecord(result);
  }
}

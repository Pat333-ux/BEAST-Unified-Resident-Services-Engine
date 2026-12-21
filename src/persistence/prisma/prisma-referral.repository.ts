
import type { PrismaClient } from "@prisma/client";

import type {
  EntityId,
  PaginatedResult,
  QueryOptions,
} from "../repository.types.js";

import type {
  ReferralRepository,
} from "../referral.repository.js";

/**
 * Temporary structural interface for the Referral Prisma model.
 *
 * The current starter Prisma schema does not yet define a Referral model.
 * This interface allows the adapter boundary to be designed without
 * pretending that the missing model already exists.
 *
 * Replace this boundary with Prisma's generated Referral model after
 * the Referral model and its related enums are added to schema.prisma.
 */
interface ReferralModelBoundary {
  findUnique(args: Record<string, unknown>): Promise<unknown>;
  findMany(args: Record<string, unknown>): Promise<unknown[]>;
  create(args: Record<string, unknown>): Promise<unknown>;
  update(args: Record<string, unknown>): Promise<unknown>;
}

/**
 * Minimal expected persisted referral shape.
 * Align this with the final Prisma Referral model.
 */
interface ReferralRecord {
  id: string;
  residentId: string;
  householdId: string | null;
  agencyId: string;
  serviceId: string | null;
  status: string;
  reason: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
}

/**
 * Referral creation input for the persistence boundary.
 * The public repository contract remains authoritative.
 */
interface ReferralCreateData {
  residentId: string;
  householdId?: string | null;
  agencyId: string;
  serviceId?: string | null;
  status: string;
  reason?: string | null;
  notes?: string | null;
}

/**
 * Referral update input for the persistence boundary.
 */
interface ReferralUpdateData {
  householdId?: string | null;
  agencyId?: string;
  serviceId?: string | null;
  status?: string;
  reason?: string | null;
  notes?: string | null;
}

/**
 * Resolve the Referral model only when it exists on the Prisma client.
 * Fails closed instead of silently dropping referral records.
 */
function getReferralModel(
  prisma: PrismaClient,
): ReferralModelBoundary {
  const model = (
    prisma as unknown as Record<string, unknown>
  ).referral;

  if (!model || typeof model !== "object") {
    throw new Error(
      "Referral Prisma model is unavailable. Add the Referral model to prisma/schema.prisma and regenerate Prisma Client.",
    );
  }

  return model as ReferralModelBoundary;
}

function asReferralRecord(value: unknown): ReferralRecord {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid referral record returned by database.");
  }

  const record = value as Partial<ReferralRecord>;

  if (
    typeof record.id !== "string" ||
    typeof record.residentId !== "string" ||
    typeof record.agencyId !== "string" ||
    typeof record.status !== "string" ||
    !(record.createdAt instanceof Date) ||
    !(record.updatedAt instanceof Date)
  ) {
    throw new Error("Referral database record has an invalid shape.");
  }

  return record as ReferralRecord;
}

export class PrismaReferralRepository
  implements ReferralRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(
    id: EntityId,
  ): Promise<ReferralRecord | null> {
    const model = getReferralModel(this.prisma);

    const result = await model.findUnique({
      where: { id, archivedAt: null },
    });

    return result ? asReferralRecord(result) : null;
  }

  async findByResidentId(
    residentId: EntityId,
    options?: QueryOptions,
  ): Promise<PaginatedResult<ReferralRecord>> {
    const model = getReferralModel(this.prisma);

    const page = Math.max(1, options?.page ?? 1);
    const pageSize = Math.min(
      100,
      Math.max(1, options?.pageSize ?? 20),
    );

    const where = {
      residentId,
      archivedAt: null,
    };

    const [records, total] = await Promise.all([
      model.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.countByResidentId(residentId),
    ]);

    return {
      data: records.map(asReferralRecord),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async create(
    input: ReferralCreateData,
  ): Promise<ReferralRecord> {
    const model = getReferralModel(this.prisma);

    const result = await model.create({
      data: {
        residentId: input.residentId,
        householdId: input.householdId ?? null,
        agencyId: input.agencyId,
        serviceId: input.serviceId ?? null,
        status: input.status,
        reason: input.reason ?? null,
        notes: input.notes ?? null,
      },
    });

    return asReferralRecord(result);
  }

  async update(
    id: EntityId,
    input: ReferralUpdateData,
  ): Promise<ReferralRecord> {
    const model = getReferralModel(this.prisma);

    const existing = await model.findUnique({
      where: { id, archivedAt: null },
    });

    if (!existing) {
      throw new Error(`Referral not found: ${id}`);
    }

    const result = await model.update({
      where: { id },
      data: {
        ...input,
        updatedAt: new Date(),
      },
    });

    return asReferralRecord(result);
  }

  async archive(id: EntityId): Promise<void> {
    const model = getReferralModel(this.prisma);

    const existing = await model.findUnique({
      where: { id, archivedAt: null },
    });

    if (!existing) {
      throw new Error(`Referral not found: ${id}`);
    }

    await model.update({
      where: { id },
      data: {
        archivedAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  private async countByResidentId(
    residentId: EntityId,
  ): Promise<number> {
    const model = getReferralModel(this.prisma);

    // The count operation is intentionally not emulated with a
    // full-table read. The final model boundary should expose count().
    const countModel = model as ReferralModelBoundary & {
      count?: (
        args: Record<string, unknown>,
      ) => Promise<number>;
    };

    if (!countModel.count) {
      throw new Error(
        "Referral Prisma model must expose count() for pagination.",
      );
    }

    return countModel.count({
      where: {
        residentId,
        archivedAt: null,
      },
    });
  }
}

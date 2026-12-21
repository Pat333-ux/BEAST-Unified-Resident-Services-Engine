
import type { PrismaClient } from "@prisma/client";

import type {
  EntityId,
  PaginatedResult,
  QueryOptions,
} from "../repository.types.js";

import type {
  AuditEventRecord,
  AuditEventRepository,
  CreateAuditEventInput,
} from "../audit-event.repository.js";

/**
 * Temporary structural boundary.
 *
 * The starter Prisma schema does not yet define an AuditEvent model.
 * Replace this boundary with Prisma's generated model after the
 * schema and client are updated.
 */
interface AuditEventModelBoundary {
  findUnique(args: Record<string, unknown>): Promise<unknown>;
  findMany(args: Record<string, unknown>): Promise<unknown[]>;
  create(args: Record<string, unknown>): Promise<unknown>;
  count(args: Record<string, unknown>): Promise<number>;
}

function getAuditEventModel(
  prisma: PrismaClient,
): AuditEventModelBoundary {
  const model = (
    prisma as unknown as Record<string, unknown>
  ).auditEvent;

  if (!model || typeof model !== "object") {
    throw new Error(
      "AuditEvent Prisma model is unavailable. Add the AuditEvent model to prisma/schema.prisma and regenerate Prisma Client.",
    );
  }

  return model as AuditEventModelBoundary;
}

function asAuditEventRecord(
  value: unknown,
): AuditEventRecord {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid audit event returned by database.");
  }

  const record = value as Partial<AuditEventRecord>;

  if (
    typeof record.id !== "string" ||
    typeof record.action !== "string" ||
    typeof record.actorId !== "string" ||
    typeof record.entityType !== "string" ||
    typeof record.entityId !== "string" ||
    !(record.createdAt instanceof Date)
  ) {
    throw new Error(
      "Audit event does not match the AuditEventRecord contract.",
    );
  }

  return record as AuditEventRecord;
}

function normalizePagination(
  options?: QueryOptions,
): { page: number; pageSize: number } {
  return {
    page: Math.max(1, options?.page ?? 1),
    pageSize: Math.min(
      100,
      Math.max(1, options?.pageSize ?? 20),
    ),
  };
}

/**
 * Prisma-backed audit event repository.
 *
 * This adapter intentionally exposes no update or delete operation.
 * Audit history should be append-only at the repository boundary.
 */
export class PrismaAuditEventRepository
  implements Pick<
    AuditEventRepository,
    | "findById"
    | "findByEntity"
    | "findByActor"
    | "create"
  >
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(
    id: EntityId,
  ): Promise<AuditEventRecord | null> {
    const model = getAuditEventModel(this.prisma);

    const result = await model.findUnique({
      where: { id },
    });

    return result
      ? asAuditEventRecord(result)
      : null;
  }

  async findByEntity(
    entityType: string,
    entityId: EntityId,
    options?: QueryOptions,
  ): Promise<PaginatedResult<AuditEventRecord>> {
    const model = getAuditEventModel(this.prisma);
    const pagination = normalizePagination(options);

    const where = {
      entityType,
      entityId,
    };

    const [records, total] = await Promise.all([
      model.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip:
          (pagination.page - 1) *
          pagination.pageSize,
        take: pagination.pageSize,
      }),
      model.count({ where }),
    ]);

    return {
      data: records.map(asAuditEventRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async findByActor(
    actorId: EntityId,
    options?: QueryOptions,
  ): Promise<PaginatedResult<AuditEventRecord>> {
    const model = getAuditEventModel(this.prisma);
    const pagination = normalizePagination(options);

    const where = { actorId };

    const [records, total] = await Promise.all([
      model.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip:
          (pagination.page - 1) *
          pagination.pageSize,
        take: pagination.pageSize,
      }),
      model.count({ where }),
    ]);

    return {
      data: records.map(asAuditEventRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async create(
    input: CreateAuditEventInput,
  ): Promise<AuditEventRecord> {
    const model = getAuditEventModel(this.prisma);

    const result = await model.create({
      data: {
        action: input.action,
        actorId: input.actorId,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: input.metadata ?? {},
      },
    });

    return asAuditEventRecord(result);
  }
}

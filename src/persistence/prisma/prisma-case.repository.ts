
import type { PrismaClient } from "@prisma/client";

import type {
  EntityId,
  PaginatedResult,
  QueryOptions,
} from "../repository.types.js";

import type {
  CaseRecord,
  CaseRepository,
  CreateCaseInput,
  UpdateCaseInput,
  CaseStatus,
} from "../case.repository.js";

interface CaseModelBoundary {
  findUnique(args: Record<string, unknown>): Promise<unknown>;
  findMany(args: Record<string, unknown>): Promise<unknown[]>;
  create(args: Record<string, unknown>): Promise<unknown>;
  update(args: Record<string, unknown>): Promise<unknown>;
  count(args: Record<string, unknown>): Promise<number>;
}

function getCaseModel(
  prisma: PrismaClient,
): CaseModelBoundary {
  const model = (
    prisma as unknown as Record<string, unknown>
  ).caseRecord;

  if (!model || typeof model !== "object") {
    throw new Error(
      "Case Prisma model is unavailable. Add the CaseRecord model to prisma/schema.prisma and regenerate Prisma Client.",
    );
  }

  return model as CaseModelBoundary;
}

function asCaseRecord(value: unknown): CaseRecord {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid case record returned by database.");
  }

  const record = value as Partial<CaseRecord>;

  if (
    typeof record.id !== "string" ||
    typeof record.residentId !== "string" ||
    typeof record.status !== "string" ||
    !(record.createdAt instanceof Date) ||
    !(record.updatedAt instanceof Date)
  ) {
    throw new Error(
      "Case database record does not match the CaseRecord contract.",
    );
  }

  return record as CaseRecord;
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

export class PrismaCaseRepository
  implements Pick<
    CaseRepository,
    | "findByResidentId"
    | "findByHouseholdId"
    | "findByStatus"
    | "create"
    | "update"
    | "updateStatus"
    | "archive"
  >
{
  constructor(private readonly prisma: PrismaClient) {}

  async findByResidentId(
    residentId: EntityId,
    options?: QueryOptions,
  ): Promise<PaginatedResult<CaseRecord>> {
    const model = getCaseModel(this.prisma);
    const pagination = normalizePagination(options);

    const where = {
      residentId,
      archivedAt: null,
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
      data: records.map(asCaseRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async findByHouseholdId(
    householdId: EntityId,
    options?: QueryOptions,
  ): Promise<PaginatedResult<CaseRecord>> {
    const model = getCaseModel(this.prisma);
    const pagination = normalizePagination(options);

    const where = {
      householdId,
      archivedAt: null,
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
      data: records.map(asCaseRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async findByStatus(
    status: CaseStatus,
    options?: QueryOptions,
  ): Promise<PaginatedResult<CaseRecord>> {
    const model = getCaseModel(this.prisma);
    const pagination = normalizePagination(options);

    const where = {
      status,
      archivedAt: null,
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
      data: records.map(asCaseRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async create(
    input: CreateCaseInput,
  ): Promise<CaseRecord> {
    const model = getCaseModel(this.prisma);

    const result = await model.create({
      data: {
        residentId: input.residentId,
        householdId: input.householdId ?? null,
        title: input.title,
        description: input.description ?? null,
        status: input.status ?? "OPEN",
        priority: input.priority,
        assignedAgencyId:
          input.assignedAgencyId ?? null,
        openedAt: new Date(),
      },
    });

    return asCaseRecord(result);
  }

  async update(
    id: EntityId,
    input: UpdateCaseInput,
  ): Promise<CaseRecord> {
    const model = getCaseModel(this.prisma);

    const existing = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Case not found: ${id}`);
    }

    const result = await model.update({
      where: { id },
      data: {
        ...input,
        updatedAt: new Date(),
      },
    });

    return asCaseRecord(result);
  }

  async updateStatus(
    id: EntityId,
    status: CaseStatus,
    actorId: string,
  ): Promise<CaseRecord> {
    const model = getCaseModel(this.prisma);

    if (!actorId.trim()) {
      throw new Error(
        "An actor ID is required to update case status.",
      );
    }

    const existing = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Case not found: ${id}`);
    }

    const result = await model.update({
      where: { id },
      data: {
        status,
        updatedAt: new Date(),
      },
    });

    return asCaseRecord(result);
  }

  async archive(
    id: EntityId,
    actorId: string,
  ): Promise<void> {
    const model = getCaseModel(this.prisma);

    if (!actorId.trim()) {
      throw new Error(
        "An actor ID is required to archive a case.",
      );
    }

    const existing = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Case not found: ${id}`);
    }

    await model.update({
      where: { id },
      data: {
        archivedAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }
}

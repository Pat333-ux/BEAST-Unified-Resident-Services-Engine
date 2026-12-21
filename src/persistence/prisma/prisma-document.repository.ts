
import type { PrismaClient } from "@prisma/client";

import type {
  EntityId,
  PaginatedResult,
  QueryOptions,
} from "../repository.types.js";

import type {
  DocumentRecord,
  DocumentRepository,
  CreateDocumentInput,
  UpdateDocumentInput,
} from "../document.repository.js";

interface DocumentModelBoundary {
  findUnique(args: Record<string, unknown>): Promise<unknown>;
  findMany(args: Record<string, unknown>): Promise<unknown[]>;
  create(args: Record<string, unknown>): Promise<unknown>;
  update(args: Record<string, unknown>): Promise<unknown>;
  count(args: Record<string, unknown>): Promise<number>;
}

function getDocumentModel(
  prisma: PrismaClient,
): DocumentModelBoundary {
  const model = (
    prisma as unknown as Record<string, unknown>
  ).document;

  if (!model || typeof model !== "object") {
    throw new Error(
      "Document Prisma model is unavailable. Add the Document model to prisma/schema.prisma and regenerate Prisma Client.",
    );
  }

  return model as DocumentModelBoundary;
}

function asDocumentRecord(
  value: unknown,
): DocumentRecord {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid document record returned by database.");
  }

  const record = value as Partial<DocumentRecord>;

  if (
    typeof record.id !== "string" ||
    typeof record.residentId !== "string" ||
    typeof record.documentType !== "string" ||
    typeof record.storageKey !== "string" ||
    !(record.createdAt instanceof Date) ||
    !(record.updatedAt instanceof Date)
  ) {
    throw new Error(
      "Document database record does not match the DocumentRecord contract.",
    );
  }

  return record as DocumentRecord;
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

export class PrismaDocumentRepository
  implements Pick<
    DocumentRepository,
    | "findById"
    | "findByResidentId"
    | "findByHouseholdId"
    | "create"
    | "update"
    | "archive"
  >
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(
    id: EntityId,
  ): Promise<DocumentRecord | null> {
    const model = getDocumentModel(this.prisma);

    const result = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    return result
      ? asDocumentRecord(result)
      : null;
  }

  async findByResidentId(
    residentId: EntityId,
    options?: QueryOptions,
  ): Promise<PaginatedResult<DocumentRecord>> {
    const model = getDocumentModel(this.prisma);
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
      data: records.map(asDocumentRecord),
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
  ): Promise<PaginatedResult<DocumentRecord>> {
    const model = getDocumentModel(this.prisma);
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
      data: records.map(asDocumentRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async create(
    input: CreateDocumentInput,
  ): Promise<DocumentRecord> {
    const model = getDocumentModel(this.prisma);

    const result = await model.create({
      data: {
        residentId: input.residentId,
        householdId: input.householdId ?? null,
        caseId: input.caseId ?? null,
        documentType: input.documentType,
        originalFileName: input.originalFileName,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        fileSizeBytes: input.fileSizeBytes,
        uploadedBy: input.uploadedBy,
        metadata: input.metadata ?? {},
      },
    });

    return asDocumentRecord(result);
  }

  async update(
    id: EntityId,
    input: UpdateDocumentInput,
  ): Promise<DocumentRecord> {
    const model = getDocumentModel(this.prisma);

    const existing = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Document not found: ${id}`);
    }

    const result = await model.update({
      where: { id },
      data: {
        ...input,
        updatedAt: new Date(),
      },
    });

    return asDocumentRecord(result);
  }

  async archive(id: EntityId): Promise<void> {
    const model = getDocumentModel(this.prisma);

    const existing = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Document not found: ${id}`);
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

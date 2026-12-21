
import type { PrismaClient } from "@prisma/client";

import type {
  EntityId,
  PaginatedResult,
  QueryOptions,
} from "../repository.types.js";

import type {
  NotificationRecord,
  NotificationRepository,
  CreateNotificationInput,
  UpdateNotificationInput,
} from "../notification.repository.js";

interface NotificationModelBoundary {
  findUnique(args: Record<string, unknown>): Promise<unknown>;
  findMany(args: Record<string, unknown>): Promise<unknown[]>;
  create(args: Record<string, unknown>): Promise<unknown>;
  update(args: Record<string, unknown>): Promise<unknown>;
  count(args: Record<string, unknown>): Promise<number>;
}

function getNotificationModel(
  prisma: PrismaClient,
): NotificationModelBoundary {
  const model = (
    prisma as unknown as Record<string, unknown>
  ).notification;

  if (!model || typeof model !== "object") {
    throw new Error(
      "Notification Prisma model is unavailable. Add the Notification model to prisma/schema.prisma and regenerate Prisma Client.",
    );
  }

  return model as NotificationModelBoundary;
}

function asNotificationRecord(
  value: unknown,
): NotificationRecord {
  if (!value || typeof value !== "object") {
    throw new Error(
      "Invalid notification record returned by database.",
    );
  }

  const record = value as Partial<NotificationRecord>;

  if (
    typeof record.id !== "string" ||
    typeof record.residentId !== "string" ||
    typeof record.title !== "string" ||
    typeof record.message !== "string" ||
    typeof record.status !== "string" ||
    !(record.createdAt instanceof Date) ||
    !(record.updatedAt instanceof Date)
  ) {
    throw new Error(
      "Notification database record does not match the NotificationRecord contract.",
    );
  }

  return record as NotificationRecord;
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

export class PrismaNotificationRepository
  implements Pick<
    NotificationRepository,
    | "findById"
    | "findByResidentId"
    | "findUnreadByResidentId"
    | "create"
    | "update"
    | "markAsRead"
    | "archive"
  >
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(
    id: EntityId,
  ): Promise<NotificationRecord | null> {
    const model = getNotificationModel(this.prisma);

    const result = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    return result
      ? asNotificationRecord(result)
      : null;
  }

  async findByResidentId(
    residentId: EntityId,
    options?: QueryOptions,
  ): Promise<PaginatedResult<NotificationRecord>> {
    const model = getNotificationModel(this.prisma);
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
      data: records.map(asNotificationRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async findUnreadByResidentId(
    residentId: EntityId,
    options?: QueryOptions,
  ): Promise<PaginatedResult<NotificationRecord>> {
    const model = getNotificationModel(this.prisma);
    const pagination = normalizePagination(options);

    const where = {
      residentId,
      status: "UNREAD",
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
      data: records.map(asNotificationRecord),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(
        total / pagination.pageSize,
      ),
    };
  }

  async create(
    input: CreateNotificationInput,
  ): Promise<NotificationRecord> {
    const model = getNotificationModel(this.prisma);

    const result = await model.create({
      data: {
        residentId: input.residentId,
        householdId: input.householdId ?? null,
        title: input.title,
        message: input.message,
        notificationType: input.notificationType,
        status: input.status ?? "UNREAD",
        deliveryChannel: input.deliveryChannel,
        relatedEntityType:
          input.relatedEntityType ?? null,
        relatedEntityId:
          input.relatedEntityId ?? null,
        scheduledFor: input.scheduledFor ?? null,
      },
    });

    return asNotificationRecord(result);
  }

  async update(
    id: EntityId,
    input: UpdateNotificationInput,
  ): Promise<NotificationRecord> {
    const model = getNotificationModel(this.prisma);

    const existing = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Notification not found: ${id}`);
    }

    const result = await model.update({
      where: { id },
      data: {
        ...input,
        updatedAt: new Date(),
      },
    });

    return asNotificationRecord(result);
  }

  async markAsRead(
    id: EntityId,
  ): Promise<NotificationRecord> {
    const model = getNotificationModel(this.prisma);

    const existing = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Notification not found: ${id}`);
    }

    const result = await model.update({
      where: { id },
      data: {
        status: "READ",
        readAt: new Date(),
        updatedAt: new Date(),
      },
    });

    return asNotificationRecord(result);
  }

  async archive(id: EntityId): Promise<void> {
    const model = getNotificationModel(this.prisma);

    const existing = await model.findUnique({
      where: {
        id,
        archivedAt: null,
      },
    });

    if (!existing) {
      throw new Error(`Notification not found: ${id}`);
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


/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Persistence Repository Contracts
 *
 * Defines the standard data-access interface used by
 * BEAST application services.
 *
 * Database implementations must satisfy these contracts.
 */

export type EntityId = string;

export interface BaseEntity {
  id: EntityId;
}

export interface PaginationOptions {
  page?: number;
  pageSize?: number;
}

export interface SortOptions<T> {
  field: keyof T;
  direction: "asc" | "desc";
}

export interface QueryOptions<T> {
  filters?: Partial<Record<keyof T, unknown>>;
  pagination?: PaginationOptions;
  sort?: SortOptions<T>;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface CreateOptions {
  actorId: string;
  correlationId?: string;
}

export interface UpdateOptions {
  actorId: string;
  correlationId?: string;
}

export interface ArchiveOptions {
  actorId: string;
  reason: string;
  correlationId?: string;
}

/**
 * Standard repository contract.
 *
 * All persistence adapters should implement this interface.
 * Services must not depend directly on database-specific APIs.
 */
export interface Repository<
  TEntity extends BaseEntity,
  TCreate,
  TUpdate
> {
  findById(id: EntityId): Promise<TEntity | null>;

  findMany(
    options?: QueryOptions<TEntity>
  ): Promise<PaginatedResult<TEntity>>;

  create(
    data: TCreate,
    options: CreateOptions
  ): Promise<TEntity>;

  update(
    id: EntityId,
    data: TUpdate,
    options: UpdateOptions
  ): Promise<TEntity>;

  archive(
    id: EntityId,
    options: ArchiveOptions
  ): Promise<boolean>;

  exists(id: EntityId): Promise<boolean>;
}

/**
 * Repository operation result.
 *
 * Provides a consistent result structure for application
 * services and integration boundaries.
 */
export interface RepositoryResult<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Transaction boundary.
 *
 * Implementations can connect this contract to the transaction
 * mechanism of the selected database.
 */
export interface TransactionContext {
  readonly transactionId: string;
}

export interface TransactionManager {
  execute<T>(
    operation: (context: TransactionContext) => Promise<T>
  ): Promise<T>;
}

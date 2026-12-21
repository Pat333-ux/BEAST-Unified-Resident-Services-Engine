
/**
 * Database pagination utilities for BEAST Unified Resident Services Engine.
 *
 * Provides consistent, bounded pagination for resident, household,
 * benefit, referral, and service records.
 */

export interface PaginationInput {
  page?: number;
  pageSize?: number;
}

export interface PaginationOptions {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

export interface PaginationMetadata {
  page: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationMetadata;
}

export interface SortingInput {
  sortBy?: string;
  sortDirection?: "asc" | "desc";
}

export interface SortingOptions {
  sortBy: string;
  sortDirection: "asc" | "desc";
}

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

/**
 * Builds safe pagination options.
 *
 * Page sizes are bounded to prevent unintentional large database reads.
 */
export function buildPaginationOptions(
  input: PaginationInput = {},
): PaginationOptions {
  const requestedPage = input.page ?? DEFAULT_PAGE;
  const requestedPageSize = input.pageSize ?? DEFAULT_PAGE_SIZE;

  if (
    !Number.isSafeInteger(requestedPage) ||
    requestedPage < 1
  ) {
    throw new Error("Page must be a positive integer.");
  }

  if (
    !Number.isSafeInteger(requestedPageSize) ||
    requestedPageSize < 1
  ) {
    throw new Error("Page size must be a positive integer.");
  }

  const pageSize = Math.min(
    requestedPageSize,
    MAX_PAGE_SIZE,
  );

  const skip = (requestedPage - 1) * pageSize;

  if (!Number.isSafeInteger(skip)) {
    throw new Error("Requested page is too large.");
  }

  return {
    page: requestedPage,
    pageSize,
    skip,
    take: pageSize,
  };
}

/**
 * Builds pagination metadata from a record count.
 */
export function buildPaginationMetadata(
  totalRecords: number,
  options: PaginationOptions,
): PaginationMetadata {
  if (
    !Number.isSafeInteger(totalRecords) ||
    totalRecords < 0
  ) {
    throw new Error("Total records must be a non-negative integer.");
  }

  const totalPages = Math.ceil(
    totalRecords / options.pageSize,
  );

  return {
    page: options.page,
    pageSize: options.pageSize,
    totalRecords,
    totalPages,
    hasNextPage: options.page < totalPages,
    hasPreviousPage: options.page > 1 && totalPages > 0,
  };
}

/**
 * Creates a standardized paginated response.
 */
export function createPaginatedResult<T>(
  data: T[],
  totalRecords: number,
  options: PaginationOptions,
): PaginatedResult<T> {
  return {
    data,
    pagination: buildPaginationMetadata(
      totalRecords,
      options,
    ),
  };
}

/**
 * Validates sorting fields against an explicit allowlist.
 *
 * Never pass arbitrary user-provided field names directly into
 * database orderBy clauses.
 */
export function buildSortingOptions(
  input: SortingInput,
  allowedFields: readonly string[],
  defaultField: string,
): SortingOptions {
  const sortBy = input.sortBy ?? defaultField;
  const sortDirection = input.sortDirection ?? "asc";

  if (!allowedFields.includes(sortBy)) {
    throw new Error("Unsupported sorting field.");
  }

  if (
    sortDirection !== "asc" &&
    sortDirection !== "desc"
  ) {
    throw new Error("Unsupported sorting direction.");
  }

  return {
    sortBy,
    sortDirection,
  };
}

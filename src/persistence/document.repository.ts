
/**
 * BEAST 3.0
 * Unified Resident Services Engine
 *
 * Document Repository Contract
 *
 * Defines persistence operations for document metadata.
 *
 * Binary document storage is handled by a separate
 * protected storage provider.
 */

import type {
  EntityId,
  PaginatedResult,
} from "./repository.types.js";

export type DocumentStatus =
  | "UPLOADED"
  | "PENDING_REVIEW"
  | "VERIFIED"
  | "REJECTED"
  | "EXPIRED"
  | "ARCHIVED";

export type DocumentCategory =
  | "IDENTITY"
  | "INCOME"
  | "RESIDENCY"
  | "HOUSEHOLD"
  | "BENEFIT_APPLICATION"
  | "MEDICAL"
  | "HOUSING"
  | "UTILITY"
  | "LEGAL"
  | "OTHER";

export interface DocumentRecord {
  id: EntityId;
  residentId: EntityId;
  householdId?: EntityId;
  caseId?: EntityId;
  benefitId?: EntityId;
  category: DocumentCategory;
  fileName: string;
  mimeType: string;
  fileSize: number;
  storageReference: string;
  checksumSha256: string;
  status: DocumentStatus;
  uploadedBy: string;
  verifiedBy?: string;
  verifiedAt?: Date;
  rejectionReason?: string;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateDocumentInput = Omit<
  DocumentRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateDocumentInput = Partial<
  Pick<
    DocumentRecord,
    | "status"
    | "verifiedBy"
    | "verifiedAt"
    | "rejectionReason"
    | "expiresAt"
  >
>;

export interface DocumentSearchOptions {
  residentId?: EntityId;
  householdId?: EntityId;
  caseId?: EntityId;
  benefitId?: EntityId;
  category?: DocumentCategory;
  status?: DocumentStatus;
  uploadedBy?: string;
  expiresBefore?: Date;
  pagination?: {
    page?: number;
    pageSize?: number;
  };
}

export interface DocumentRepository {
  create(
    data: CreateDocumentInput
  ): Promise<DocumentRecord>;

  findById(
    id: EntityId
  ): Promise<DocumentRecord | null>;

  findByChecksum(
    checksumSha256: string
  ): Promise<DocumentRecord[]>;

  search(
    options: DocumentSearchOptions
  ): Promise<PaginatedResult<DocumentRecord>>;

  update(
    id: EntityId,
    data: UpdateDocumentInput
  ): Promise<DocumentRecord>;

  findByResident(
    residentId: EntityId
  ): Promise<DocumentRecord[]>;

  findByCase(
    caseId: EntityId
  ): Promise<DocumentRecord[]>;

  findExpiringDocuments(
    before: Date
  ): Promise<DocumentRecord[]>;

  archive(
    id: EntityId,
    actorId: string,
    reason: string
  ): Promise<boolean>;
}

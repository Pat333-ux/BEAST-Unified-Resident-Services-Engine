
import { createHash, randomUUID } from "node:crypto";
import type { AuditEvent } from "../domain/models";

/**
 * Entity types supported by the centralized audit engine.
 * Extend this union when new audited domains are introduced.
 */
export type AuditEntityType =
  | "resident"
  | "household"
  | "service_request"
  | "referral"
  | "case"
  | "consent"
  | "organization"
  | "coordination"
  | "authentication"
  | "integration";

export type AuditEventInput = Omit<
  AuditEvent,
  "id" | "createdAt" | "entityType"
> & {
  entityType: AuditEntityType;
};

export type StoredAuditEvent = Omit<AuditEvent, "entityType"> & {
  entityType: AuditEntityType;
  previousHash: string;
  eventHash: string;
};

export interface AuditRepository {
  /**
   * The implementation must execute this operation atomically:
   * 1. Read the latest event hash.
   * 2. Call buildRecord with that hash.
   * 3. Persist the resulting record.
   *
   * Use a database transaction or equivalent concurrency control.
   */
  appendAtomically(
    event: Omit<AuditEventInput, "id" | "createdAt"> & {
      id: string;
      createdAt: string;
    },
    buildRecord: (previousHash: string) => StoredAuditEvent
  ): Promise<StoredAuditEvent>;

  findByEntity(
    entityType: AuditEntityType,
    entityId: string
  ): Promise<StoredAuditEvent[]>;

  findById(id: string): Promise<StoredAuditEvent | null>;
}

const GENESIS_HASH = "GENESIS";

const MAX_METADATA_BYTES = 8_192;
const MAX_METADATA_DEPTH = 5;
const MAX_METADATA_ENTRIES = 50;

const SENSITIVE_KEY_PATTERN =
  /(password|secret|token|authorization|credential|ssn|social.?security|date.?of.?birth|dob|email|phone|address|medical|diagnosis|clinical|message|notes|description|payload|content|resident.?id|household.?id)/i;

function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

/**
 * Removes sensitive fields and limits metadata complexity.
 * Never pass complete request bodies or resident records to the audit engine.
 */
function sanitizeMetadata(
  value: unknown,
  depth = 0
): Record<string, unknown> {
  if (value === undefined || value === null) {
    return {};
  }

  if (!isPlainObject(value)) {
    throw new Error("Audit metadata must be a plain object.");
  }

  if (depth > MAX_METADATA_DEPTH) {
    throw new Error("Audit metadata exceeds the maximum nesting depth.");
  }

  const result: Record<string, unknown> = {};
  const entries = Object.entries(value);

  if (entries.length > MAX_METADATA_ENTRIES) {
    throw new Error("Audit metadata contains too many fields.");
  }

  for (const [key, item] of entries) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      continue;
    }

    if (
      item === null ||
      typeof item === "string" ||
      typeof item === "boolean" ||
      (typeof item === "number" && Number.isFinite(item))
    ) {
      result[key] = item;
      continue;
    }

    if (Array.isArray(item)) {
      if (item.length > MAX_METADATA_ENTRIES) {
        throw new Error(`Audit metadata array "${key}" is too large.`);
      }

      result[key] = item.map((entry) => {
        if (
          entry === null ||
          typeof entry === "string" ||
          typeof entry === "boolean" ||
          (typeof entry === "number" && Number.isFinite(entry))
        ) {
          return entry;
        }

        if (isPlainObject(entry)) {
          return sanitizeMetadata(entry, depth + 1);
        }

        throw new Error(
          `Unsupported value in audit metadata array "${key}".`
        );
      });

      continue;
    }

    if (isPlainObject(item)) {
      result[key] = sanitizeMetadata(item, depth + 1);
      continue;
    }

    throw new Error(`Unsupported audit metadata value for "${key}".`);
  }

  return result;
}

/**
 * Stable JSON serialization ensures equivalent objects produce
 * equivalent hash inputs regardless of property insertion order.
 */
function canonicalize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }

  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();

    return `{${keys
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonicalize(value[key])}`
      )
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function calculateEventHash(
  event: Omit<StoredAuditEvent, "eventHash">
): string {
  return createHash("sha256")
    .update(canonicalize(event))
    .digest("hex");
}

function validateRequiredString(
  value: string,
  fieldName: string,
  maximumLength = 200
): void {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > maximumLength
  ) {
    throw new Error(`Invalid audit field: ${fieldName}.`);
  }
}

export class AuditService {
  constructor(
    private readonly repository: AuditRepository
  ) {}

  /**
   * Records a new audit event.
   *
   * Hash creation and persistence are coordinated through the
   * repository's atomic append operation.
   */
  async record(input: AuditEventInput): Promise<StoredAuditEvent> {
    validateRequiredString(input.actorId, "actorId");
    validateRequiredString(input.action, "action");
    validateRequiredString(input.entityId, "entityId");

    const allowedEntityTypes: AuditEntityType[] = [
      "resident",
      "household",
      "service_request",
      "referral",
      "case",
      "consent",
      "organization",
      "coordination",
      "authentication",
      "integration"
    ];

    if (!allowedEntityTypes.includes(input.entityType)) {
      throw new Error("Unsupported audit entity type.");
    }

    const safeMetadata = sanitizeMetadata(input.metadata);

    if (
      Buffer.byteLength(JSON.stringify(safeMetadata), "utf8") >
      MAX_METADATA_BYTES
    ) {
      throw new Error("Audit metadata exceeds the maximum allowed size.");
    }

    const event = {
      ...input,
      metadata: safeMetadata,
      id: randomUUID(),
      createdAt: new Date().toISOString()
    };

    return this.repository.appendAtomically(event, (previousHash) => {
      const previous = previousHash || GENESIS_HASH;

      const recordWithoutHash: Omit<
        StoredAuditEvent,
        "eventHash"
      > = {
        ...event,
        previousHash: previous
      };

      return {
        ...recordWithoutHash,
        eventHash: calculateEventHash(recordWithoutHash)
      };
    });
  }

  async getByEntity(
    entityType: AuditEntityType,
    entityId: string
  ): Promise<StoredAuditEvent[]> {
    validateRequiredString(entityId, "entityId");

    return this.repository.findByEntity(entityType, entityId);
  }

  async getById(id: string): Promise<StoredAuditEvent | null> {
    validateRequiredString(id, "id");

    return this.repository.findById(id);
  }

  /**
   * Checks an individual record's hash.
   * Full-chain verification must also confirm that each record's
   * previousHash matches the preceding record's eventHash.
   */
  verifyRecord(record: StoredAuditEvent): boolean {
    if (!record || !record.eventHash || !record.previousHash) {
      return false;
    }

    const { eventHash, ...recordWithoutHash } = record;

    return calculateEventHash(recordWithoutHash) === eventHash;
  }

  /**
   * Verifies a sequence of events in chronological append order.
   * The first event must reference GENESIS unless a trusted checkpoint
   * is supplied by the calling system.
   */
  verifyChain(
    records: StoredAuditEvent[],
    startingHash = GENESIS_HASH
  ): boolean {
    let expectedPreviousHash = startingHash;

    for (const record of records) {
      if (record.previousHash !== expectedPreviousHash) {
        return false;
      }

      if (!this.verifyRecord(record)) {
        return false;
      }

      expectedPreviousHash = record.eventHash;
    }

    return true;
  }
}

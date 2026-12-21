
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

interface AuditEvent {
  id: string;
  sequence: number;
  entityType: string;
  entityId: string;
  action: string;
  actorId: string;
  occurredAt: string;
  previousHash: string | null;
  hash: string;
}

function calculateAuditHash(
  event: Omit<AuditEvent, "hash">,
): string {
  const canonicalPayload = JSON.stringify({
    id: event.id,
    sequence: event.sequence,
    entityType: event.entityType,
    entityId: event.entityId,
    action: event.action,
    actorId: event.actorId,
    occurredAt: event.occurredAt,
    previousHash: event.previousHash,
  });

  return createHash("sha256")
    .update(canonicalPayload)
    .digest("hex");
}

function verifyAuditChain(events: AuditEvent[]): boolean {
  let previousHash: string | null = null;

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];

    if (event.sequence !== index + 1) {
      return false;
    }

    if (event.previousHash !== previousHash) {
      return false;
    }

    const { hash, ...payload } = event;
    const expectedHash = calculateAuditHash(payload);

    if (hash !== expectedHash) {
      return false;
    }

    previousHash = hash;
  }

  return true;
}

function createAuditEvent(
  input: Omit<AuditEvent, "hash">,
): AuditEvent {
  return {
    ...input,
    hash: calculateAuditHash(input),
  };
}

describe("Audit event integrity", () => {
  const firstEvent = createAuditEvent({
    id: "audit-001",
    sequence: 1,
    entityType: "resident",
    entityId: "resident-001",
    action: "RESIDENT_CREATED",
    actorId: "system-001",
    occurredAt: "2026-01-01T10:00:00.000Z",
    previousHash: null,
  });

  const secondEvent = createAuditEvent({
    id: "audit-002",
    sequence: 2,
    entityType: "resident",
    entityId: "resident-001",
    action: "RESIDENT_UPDATED",
    actorId: "worker-001",
    occurredAt: "2026-01-01T10:05:00.000Z",
    previousHash: firstEvent.hash,
  });

  it("accepts a valid audit chain", () => {
    expect(
      verifyAuditChain([firstEvent, secondEvent]),
    ).toBe(true);
  });

  it("rejects an altered audit event", () => {
    const alteredEvent = {
      ...secondEvent,
      action: "RESIDENT_DELETED",
    };

    expect(
      verifyAuditChain([firstEvent, alteredEvent]),
    ).toBe(false);
  });

  it("rejects an incorrect previous hash", () => {
    const alteredEvent = {
      ...secondEvent,
      previousHash: "invalid-previous-hash",
    };

    expect(
      verifyAuditChain([firstEvent, alteredEvent]),
    ).toBe(false);
  });

  it("rejects an incorrect event sequence", () => {
    const alteredEvent = {
      ...secondEvent,
      sequence: 3,
    };

    expect(
      verifyAuditChain([firstEvent, alteredEvent]),
    ).toBe(false);
  });

  it("rejects events whose hash has been modified", () => {
    const alteredEvent = {
      ...secondEvent,
      hash: "tampered-hash",
    };

    expect(
      verifyAuditChain([firstEvent, alteredEvent]),
    ).toBe(false);
  });

  it("rejects an empty or incomplete chain when an event is missing", () => {
    expect(
      verifyAuditChain([secondEvent]),
    ).toBe(false);
  });
});

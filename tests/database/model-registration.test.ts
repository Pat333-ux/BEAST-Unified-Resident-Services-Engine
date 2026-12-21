
import { describe, expect, it } from "vitest";

import { prisma } from "../../src/database/prisma";
import {
  DEFAULT_REQUIRED_MODELS,
  validateDatabaseModels,
} from "../../src/database/database.model-validation";

describe("Database model registration", () => {
  it("should expose all required model names", () => {
    expect(DEFAULT_REQUIRED_MODELS).toEqual(
      expect.arrayContaining([
        "Resident",
        "Household",
        "HouseholdMember",
        "Benefit",
        "Agency",
        "Service",
        "Referral",
        "CaseRecord",
        "AuditEvent",
        "Document",
        "Notification",
      ]),
    );
  });

  it("should register all required Prisma delegates", () => {
    const result = validateDatabaseModels(prisma);

    expect(result.valid).toBe(true);
    expect(result.missingModels).toEqual([]);
  });

  it("should expose the resident delegate", () => {
    expect(prisma.resident).toBeDefined();
  });

  it("should expose the household delegate", () => {
    expect(prisma.household).toBeDefined();
  });

  it("should expose the household member delegate", () => {
    expect(prisma.householdMember).toBeDefined();
  });

  it("should expose the benefit delegate", () => {
    expect(prisma.benefit).toBeDefined();
  });

  it("should expose the agency delegate", () => {
    expect(prisma.agency).toBeDefined();
  });

  it("should expose the service delegate", () => {
    expect(prisma.service).toBeDefined();
  });

  it("should expose the referral delegate", () => {
    expect(prisma.referral).toBeDefined();
  });

  it("should expose the case record delegate", () => {
    expect(prisma.caseRecord).toBeDefined();
  });

  it("should expose the audit event delegate", () => {
    expect(prisma.auditEvent).toBeDefined();
  });

  it("should expose the document delegate", () => {
    expect(prisma.document).toBeDefined();
  });

  it("should expose the notification delegate", () => {
    expect(prisma.notification).toBeDefined();
  });
});

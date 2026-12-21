
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const schemaPath = resolve(process.cwd(), "prisma/schema.prisma");

describe("Prisma schema validation", () => {
  it("should have a Prisma schema file", () => {
    expect(() => readFileSync(schemaPath, "utf8")).not.toThrow();
  });

  it("should use PostgreSQL as the datasource provider", () => {
    const schema = readFileSync(schemaPath, "utf8");

    expect(schema).toMatch(
      /datasource\s+db\s*\{[\s\S]*?provider\s*=\s*"postgresql"/,
    );
  });

  it("should define the Prisma client generator", () => {
    const schema = readFileSync(schemaPath, "utf8");

    expect(schema).toMatch(
      /generator\s+client\s*\{[\s\S]*?provider\s*=\s*"prisma-client-js"/,
    );
  });

  it.each([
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
  ])("should define the %s model", (modelName) => {
    const schema = readFileSync(schemaPath, "utf8");

    const modelPattern = new RegExp(
      `model\\s+${modelName}\\s*\\{`,
    );

    expect(schema).toMatch(modelPattern);
  });

  it("should define the expected resident and household status enums", () => {
    const schema = readFileSync(schemaPath, "utf8");

    expect(schema).toMatch(/enum\s+ResidentStatus\s*\{/);
    expect(schema).toMatch(/enum\s+HouseholdStatus\s*\{/);
    expect(schema).toMatch(
      /enum\s+HouseholdMembershipStatus\s*\{/,
    );
  });
});


import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;

const integrationEnabled =
  process.env.RUN_DATABASE_INTEGRATION_TESTS === "true" &&
  Boolean(databaseUrl);

describe.skipIf(!integrationEnabled)(
  "Database integration",
  () => {
    let prisma: PrismaClient;

    beforeAll(async () => {
      prisma = new PrismaClient();
      await prisma.$connect();
    });

    afterAll(async () => {
      if (prisma) {
        await prisma.$disconnect();
      }
    });

    it("should connect to the configured database", async () => {
      await expect(prisma.$queryRaw`SELECT 1`).resolves.toBeDefined();
    });

    it("should expose the expected resident model", async () => {
      expect(prisma.resident).toBeDefined();
    });

    it("should expose the expected household model", async () => {
      expect(prisma.household).toBeDefined();
    });

    it("should expose the expected benefit model", async () => {
      expect(prisma.benefit).toBeDefined();
    });

    it("should expose the expected agency model", async () => {
      expect(prisma.agency).toBeDefined();
    });

    it("should expose the expected service model", async () => {
      expect(prisma.service).toBeDefined();
    });

    it("should expose the expected referral model", async () => {
      expect(prisma.referral).toBeDefined();
    });

    it("should expose the expected case record model", async () => {
      expect(prisma.caseRecord).toBeDefined();
    });

    it("should expose the expected audit event model", async () => {
      expect(prisma.auditEvent).toBeDefined();
    });

    it("should expose the expected document model", async () => {
      expect(prisma.document).toBeDefined();
    });

    it("should expose the expected notification model", async () => {
      expect(prisma.notification).toBeDefined();
    });

    it("should execute a database transaction", async () => {
      const result = await prisma.$transaction(async (transaction) => {
        const rows = await transaction.$queryRaw<
          Array<{ result: number }>
        >`SELECT 1 AS result`;

        return rows[0]?.result;
      });

      expect(Number(result)).toBe(1);
    });
  },
);

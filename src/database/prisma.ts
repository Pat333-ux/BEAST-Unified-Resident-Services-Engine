
import { PrismaClient } from "@prisma/client";

/**
 * Shared Prisma client for BEAST Unified Resident Services Engine.
 *
 * Reuses a single PrismaClient instance during development to prevent
 * unnecessary database connections caused by module reloads.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;

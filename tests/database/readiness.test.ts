
import { beforeEach, describe, expect, it, vi } from "vitest";

const readinessMocks = vi.hoisted(() => ({
  validateDatabaseModels: vi.fn(),
  checkDatabaseHealth: vi.fn(),
  checkDatabaseMigrations: vi.fn(),
}));

vi.mock("../../src/database/database.model-validation", () => ({
  validateDatabaseModels: readinessMocks.validateDatabaseModels,
}));

vi.mock("../../src/database/database.health", () => ({
  checkDatabaseHealth: readinessMocks.checkDatabaseHealth,
}));

vi.mock("../../src/database/database.migration-check", () => ({
  checkDatabaseMigrations: readinessMocks.checkDatabaseMigrations,
}));

import {
  checkDatabaseReadiness,
} from "../../src/database/database.readiness";

describe("Database readiness", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    readinessMocks.validateDatabaseModels.mockResolvedValue({
      valid: true,
      missingModels: [],
    });

    readinessMocks.checkDatabaseHealth.mockResolvedValue({
      healthy: true,
    });

    readinessMocks.checkDatabaseMigrations.mockResolvedValue({
      status: "CURRENT",
      pendingMigrations: [],
      failedMigrations: [],
    });
  });

  it("reports ready when all database checks pass", async () => {
    const result = await checkDatabaseReadiness();

    expect(result.ready).toBe(true);
  });

  it("reports not ready when required models are missing", async () => {
    readinessMocks.validateDatabaseModels.mockResolvedValue({
      valid: false,
      missingModels: ["Benefit"],
    });

    const result = await checkDatabaseReadiness();

    expect(result.ready).toBe(false);
  });

  it("reports not ready when the database connection fails", async () => {
    readinessMocks.checkDatabaseHealth.mockResolvedValue({
      healthy: false,
    });

    const result = await checkDatabaseReadiness();

    expect(result.ready).toBe(false);
  });

  it("reports not ready when migrations have failed", async () => {
    readinessMocks.checkDatabaseMigrations.mockResolvedValue({
      status: "FAILED",
      pendingMigrations: [],
      failedMigrations: ["migration_test"],
    });

    const result = await checkDatabaseReadiness();

    expect(result.ready).toBe(false);
  });

  it("reports not ready when migrations are pending", async () => {
    readinessMocks.checkDatabaseMigrations.mockResolvedValue({
      status: "PENDING",
      pendingMigrations: ["migration_test"],
      failedMigrations: [],
    });

    const result = await checkDatabaseReadiness();

    expect(result.ready).toBe(false);
  });

  it("does not treat a readiness-check exception as success", async () => {
    readinessMocks.checkDatabaseHealth.mockRejectedValue(
      new Error("Database unavailable"),
    );

    await expect(
      checkDatabaseReadiness(),
    ).rejects.toThrow("Database unavailable");
  });
});


import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("../../src/database/prisma", () => ({
  prisma: {
    household: {
      findUnique: prismaMocks.findUnique,
      findFirst: prismaMocks.findFirst,
      create: prismaMocks.create,
      update: prismaMocks.update,
      delete: prismaMocks.delete,
    },
  },
}));

import { PrismaHouseholdRepository } from "../../src/persistence/prisma/prisma-household.repository";

describe("PrismaHouseholdRepository", () => {
  let repository: PrismaHouseholdRepository;

  const householdFixture = {
    id: "household-test-001",
    name: "Test Household",
    status: "ACTIVE",
    primaryResidentId: "resident-test-001",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    members: [
      {
        id: "membership-test-001",
        householdId: "household-test-001",
        residentId: "resident-test-001",
        status: "ACTIVE",
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new PrismaHouseholdRepository();
  });

  it("finds a household by identifier", async () => {
    prismaMocks.findUnique.mockResolvedValue(householdFixture);

    const result = await repository.findById(
      householdFixture.id,
    );

    expect(prismaMocks.findUnique).toHaveBeenCalled();
    expect(result).toEqual(householdFixture);
  });

  it("returns null when a household does not exist", async () => {
    prismaMocks.findUnique.mockResolvedValue(null);

    const result = await repository.findById("missing-household");

    expect(result).toBeNull();
  });

  it("finds a household associated with a resident", async () => {
    prismaMocks.findFirst.mockResolvedValue(householdFixture);

    const result = await repository.findByResidentId(
      "resident-test-001",
    );

    expect(prismaMocks.findFirst).toHaveBeenCalled();
    expect(result).toEqual(householdFixture);
  });

  it("creates a household record", async () => {
    prismaMocks.create.mockResolvedValue(householdFixture);

    const input = {
      name: "Test Household",
      primaryResidentId: "resident-test-001",
    };

    const result = await repository.create(input);

    expect(prismaMocks.create).toHaveBeenCalled();
    expect(result).toEqual(householdFixture);
  });

  it("updates an existing household", async () => {
    const updatedHousehold = {
      ...householdFixture,
      name: "Updated Household",
    };

    prismaMocks.update.mockResolvedValue(updatedHousehold);

    const result = await repository.update(
      householdFixture.id,
      { name: "Updated Household" },
    );

    expect(prismaMocks.update).toHaveBeenCalled();
    expect(result).toEqual(updatedHousehold);
  });

  it("deletes a household record", async () => {
    prismaMocks.delete.mockResolvedValue(householdFixture);

    await repository.delete(householdFixture.id);

    expect(prismaMocks.delete).toHaveBeenCalled();
  });

  it("propagates database errors", async () => {
    prismaMocks.findUnique.mockRejectedValue(
      new Error("Household database unavailable"),
    );

    await expect(
      repository.findById(householdFixture.id),
    ).rejects.toThrow("Household database unavailable");
  });
});

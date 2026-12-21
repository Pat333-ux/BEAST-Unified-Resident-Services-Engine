
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("../../src/database/prisma", () => ({
  prisma: {
    resident: {
      findUnique: prismaMocks.findUnique,
      create: prismaMocks.create,
      update: prismaMocks.update,
      delete: prismaMocks.delete,
    },
  },
}));

import { PrismaResidentRepository } from "../../src/persistence/prisma/prisma-resident.repository";

describe("PrismaResidentRepository", () => {
  let repository: PrismaResidentRepository;

  const residentFixture = {
    id: "resident-test-001",
    firstName: "Test",
    lastName: "Resident",
    email: "resident-test@example.invalid",
    phone: null,
    status: "ACTIVE",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new PrismaResidentRepository();
  });

  it("finds a resident by identifier", async () => {
    prismaMocks.findUnique.mockResolvedValue(residentFixture);

    const result = await repository.findById(
      residentFixture.id,
    );

    expect(prismaMocks.findUnique).toHaveBeenCalled();
    expect(result).toEqual(residentFixture);
  });

  it("returns null when a resident does not exist", async () => {
    prismaMocks.findUnique.mockResolvedValue(null);

    const result = await repository.findById("missing-resident");

    expect(result).toBeNull();
  });

  it("creates a resident record", async () => {
    prismaMocks.create.mockResolvedValue(residentFixture);

    const input = {
      firstName: "Test",
      lastName: "Resident",
      email: "resident-test@example.invalid",
    };

    const result = await repository.create(input);

    expect(prismaMocks.create).toHaveBeenCalled();
    expect(result).toEqual(residentFixture);
  });

  it("updates an existing resident", async () => {
    const updatedResident = {
      ...residentFixture,
      firstName: "Updated",
    };

    prismaMocks.update.mockResolvedValue(updatedResident);

    const result = await repository.update(
      residentFixture.id,
      { firstName: "Updated" },
    );

    expect(prismaMocks.update).toHaveBeenCalled();
    expect(result).toEqual(updatedResident);
  });

  it("deletes a resident record", async () => {
    prismaMocks.delete.mockResolvedValue(residentFixture);

    await repository.delete(residentFixture.id);

    expect(prismaMocks.delete).toHaveBeenCalled();
  });

  it("propagates database errors", async () => {
    prismaMocks.findUnique.mockRejectedValue(
      new Error("Database unavailable"),
    );

    await expect(
      repository.findById(residentFixture.id),
    ).rejects.toThrow("Database unavailable");
  });
});

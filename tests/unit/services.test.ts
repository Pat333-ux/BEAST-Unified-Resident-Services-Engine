
import { describe, it, expect, vi, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";

import { ResidentService } from "../../src/services/resident.service";
import { HouseholdService } from "../../src/services/household.service";
import { ConsentService } from "../../src/services/consent.service";
import { ServiceRequestService } from "../../src/services/service-request.service";
import { ReferralService } from "../../src/services/referral.service";
import { CaseManagementService } from "../../src/services/case-management.service";

describe("BEAST Resident Services Engine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Resident service", () => {
    it("creates a resident and records an audit event", async () => {
      const residentId = randomUUID();

      const repository = {
        create: vi.fn().mockImplementation(async (data) => ({
          ...data,
          id: residentId,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
        findById: vi.fn(),
        update: vi.fn(),
        archive: vi.fn(),
      };

      const audit = {
        record: vi.fn().mockResolvedValue(undefined),
      };

      const service = new ResidentService(repository, audit);

      const result = await service.create(
        {
          firstName: "Test",
          lastName: "Resident",
          email: "resident@example.test",
          phone: "8125550100",
        } as never,
        "test-actor"
      );

      expect(result.id).toBe(residentId);
      expect(repository.create).toHaveBeenCalledTimes(1);
      expect(audit.record).toHaveBeenCalledTimes(1);
    });

    it("returns a resident when the repository finds the record", async () => {
      const resident = {
        id: randomUUID(),
        firstName: "Test",
        lastName: "Resident",
        status: "active",
      };

      const repository = {
        create: vi.fn(),
        findById: vi.fn().mockResolvedValue(resident),
        update: vi.fn(),
        archive: vi.fn(),
      };

      const audit = { record: vi.fn() };
      const service = new ResidentService(repository, audit);

      const result = await service.getById(resident.id);

      expect(result).toEqual(resident);
      expect(repository.findById).toHaveBeenCalledWith(resident.id);
    });
  });

  describe("Household service", () => {
    it("rejects a household with an unverified resident", async () => {
      const repository = {
        create: vi.fn(),
        findById: vi.fn(),
        update: vi.fn(),
        createAssessment: vi.fn(),
      };

      const residentVerifier = {
        verifyActiveResidents: vi
          .fn()
          .mockRejectedValue(new Error("Resident not found")),
      };

      const audit = { record: vi.fn() };

      const service = new HouseholdService(
        repository,
        residentVerifier,
        audit
      );

      await expect(
        service.create(
          {
            primaryResidentId: randomUUID(),
            members: [],
          } as never,
          "test-actor"
        )
      ).rejects.toThrow("Resident not found");

      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe("Consent service", () => {
    it("does not authorize access when consent is absent", async () => {
      const repository = {
        create: vi.fn(),
        findActiveConsent: vi.fn().mockResolvedValue(null),
        revoke: vi.fn(),
      };

      const residentVerifier = {
        verifyExists: vi.fn().mockResolvedValue(true),
      };

      const organizationVerifier = {
        verifyExists: vi.fn().mockResolvedValue(true),
      };

      const audit = { record: vi.fn() };

      const service = new ConsentService(
        repository,
        residentVerifier,
        organizationVerifier,
        audit
      );

      const result = await service.verifyConsent({
        residentId: randomUUID(),
        organizationId: randomUUID(),
        purpose: "service_referral",
        dataCategories: ["contact"],
      } as never);

      expect(result).toBe(false);
    });
  });

  describe("Service request service", () => {
    it("rejects requests for nonexistent residents", async () => {
      const repository = {
        create: vi.fn(),
        findById: vi.fn(),
        update: vi.fn(),
        list: vi.fn(),
      };

      const residentVerifier = {
        verifyActive: vi
          .fn()
          .mockRejectedValue(new Error("Resident not found")),
      };

      const organizationVerifier = {
        verifyActive: vi.fn(),
      };

      const audit = { record: vi.fn() };

      const service = new ServiceRequestService(
        repository,
        residentVerifier,
        organizationVerifier,
        audit
      );

      await expect(
        service.create(
          {
            residentId: randomUUID(),
            category: "housing",
          } as never,
          "test-actor"
        )
      ).rejects.toThrow("Resident not found");

      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe("Referral service", () => {
    it("does not create a referral without valid consent", async () => {
      const repository = {
        create: vi.fn(),
        findActiveDuplicate: vi.fn(),
        findById: vi.fn(),
        update: vi.fn(),
      };

      const requestVerifier = {
        verifyExists: vi.fn().mockResolvedValue(true),
      };

      const organizationVerifier = {
        verifyActive: vi.fn().mockResolvedValue(true),
      };

      const consentVerifier = {
        verifyConsent: vi.fn().mockResolvedValue(false),
      };

      const audit = { record: vi.fn() };

      const service = new ReferralService(
        repository,
        requestVerifier,
        organizationVerifier,
        consentVerifier,
        audit
      );

      await expect(
        service.create(
          {
            serviceRequestId: randomUUID(),
            organizationId: randomUUID(),
            residentId: randomUUID(),
            consentId: randomUUID(),
          } as never,
          "test-actor"
        )
      ).rejects.toThrow();

      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe("Case management service", () => {
    it("rejects case creation for an unverified resident", async () => {
      const repository = {
        create: vi.fn(),
        findById: vi.fn(),
        update: vi.fn(),
        addActivity: vi.fn(),
        listByResident: vi.fn(),
      };

      const residentVerifier = {
        verifyActive: vi
          .fn()
          .mockRejectedValue(new Error("Resident not found")),
      };

      const householdVerifier = {
        verifyExists: vi.fn(),
      };

      const audit = { record: vi.fn() };

      const service = new CaseManagementService(
        repository,
        residentVerifier,
        householdVerifier,
        audit
      );

      await expect(
        service.create(
          {
            residentId: randomUUID(),
            title: "Housing assistance",
          } as never,
          "test-actor"
        )
      ).rejects.toThrow("Resident not found");

      expect(repository.create).not.toHaveBeenCalled();
    });
  });
});

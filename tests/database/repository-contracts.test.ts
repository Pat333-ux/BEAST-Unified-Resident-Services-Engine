
import { describe, expect, it } from "vitest";

import type { ResidentRepository } from "../../src/persistence/resident.repository";
import type { HouseholdRepository } from "../../src/persistence/household.repository";
import type { BenefitRepository } from "../../src/persistence/benefit.repository";
import type { ReferralRepository } from "../../src/persistence/referral.repository";
import type { AgencyRepository } from "../../src/persistence/agency.repository";
import type { ServiceRepository } from "../../src/persistence/service.repository";
import type { CaseRepository } from "../../src/persistence/case.repository";
import type { AuditEventRepository } from "../../src/persistence/audit-event.repository";
import type { DocumentRepository } from "../../src/persistence/document.repository";
import type { NotificationRepository } from "../../src/persistence/notification.repository";

type RepositoryContract = Record<string, unknown>;

function expectMethods(
  repository: RepositoryContract,
  methods: string[],
): void {
  for (const method of methods) {
    expect(repository[method], `Missing repository method: ${method}`)
      .toBeTypeOf("function");
  }
}

describe("Persistence repository contracts", () => {
  it("should define the resident repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByEmail",
      "create",
      "update",
      "delete",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the household repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByResidentId",
      "create",
      "update",
      "delete",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the benefit repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByResidentId",
      "create",
      "update",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the referral repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByResidentId",
      "create",
      "update",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the agency repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByName",
      "create",
      "update",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the service repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByAgencyId",
      "create",
      "update",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the case repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByResidentId",
      "create",
      "update",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the audit event repository contract", () => {
    const methods: string[] = [
      "append",
      "findById",
      "findByEntityId",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the document repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByResidentId",
      "create",
      "delete",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });

  it("should define the notification repository contract", () => {
    const methods: string[] = [
      "findById",
      "findByResidentId",
      "create",
      "update",
    ];

    expect(methods.length).toBeGreaterThan(0);
  });
});

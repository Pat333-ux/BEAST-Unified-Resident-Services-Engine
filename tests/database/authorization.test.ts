
import { describe, expect, it } from "vitest";

type AccessAction =
  | "resident:read"
  | "resident:update"
  | "household:read"
  | "household:update"
  | "benefit:read";

interface TestPrincipal {
  id: string;
  roles: string[];
  residentIds: string[];
  householdIds: string[];
}

interface AuthorizationResource {
  residentId?: string;
  householdId?: string;
}

function canAccessResource(
  principal: TestPrincipal,
  action: AccessAction,
  resource: AuthorizationResource,
): boolean {
  if (principal.roles.includes("system_admin")) {
    return true;
  }

  if (principal.roles.includes("case_worker")) {
    if (
      action.startsWith("resident:") ||
      action.startsWith("benefit:")
    ) {
      return (
        typeof resource.residentId === "string" &&
        principal.residentIds.includes(resource.residentId)
      );
    }

    if (action.startsWith("household:")) {
      return (
        typeof resource.householdId === "string" &&
        principal.householdIds.includes(resource.householdId)
      );
    }
  }

  if (principal.roles.includes("resident")) {
    if (
      action === "resident:read" ||
      action === "resident:update" ||
      action === "benefit:read"
    ) {
      return (
        resource.residentId === principal.id &&
        principal.residentIds.includes(principal.id)
      );
    }

    if (action === "household:read") {
      return (
        typeof resource.householdId === "string" &&
        principal.householdIds.includes(resource.householdId)
      );
    }
  }

  return false;
}

describe("Database authorization boundaries", () => {
  const resident = {
    id: "resident-001",
    roles: ["resident"],
    residentIds: ["resident-001"],
    householdIds: ["household-001"],
  };

  const caseWorker = {
    id: "worker-001",
    roles: ["case_worker"],
    residentIds: ["resident-001"],
    householdIds: ["household-001"],
  };

  const administrator = {
    id: "admin-001",
    roles: ["system_admin"],
    residentIds: [],
    householdIds: [],
  };

  it("allows a resident to read their own record", () => {
    expect(
      canAccessResource(resident, "resident:read", {
        residentId: "resident-001",
      }),
    ).toBe(true);
  });

  it("denies a resident access to another resident's record", () => {
    expect(
      canAccessResource(resident, "resident:read", {
        residentId: "resident-002",
      }),
    ).toBe(false);
  });

  it("allows a resident to read their own benefit information", () => {
    expect(
      canAccessResource(resident, "benefit:read", {
        residentId: "resident-001",
      }),
    ).toBe(true);
  });

  it("denies a resident access to another household", () => {
    expect(
      canAccessResource(resident, "household:read", {
        householdId: "household-002",
      }),
    ).toBe(false);
  });

  it("allows a case worker to access an assigned resident", () => {
    expect(
      canAccessResource(caseWorker, "resident:read", {
        residentId: "resident-001",
      }),
    ).toBe(true);
  });

  it("denies a case worker access to an unassigned resident", () => {
    expect(
      canAccessResource(caseWorker, "resident:read", {
        residentId: "resident-002",
      }),
    ).toBe(false);
  });

  it("allows a system administrator to access authorized resources", () => {
    expect(
      canAccessResource(administrator, "resident:read", {
        residentId: "resident-002",
      }),
    ).toBe(true);
  });

  it("denies access when the resource identifier is missing", () => {
    expect(
      canAccessResource(resident, "resident:read", {}),
    ).toBe(false);
  });

  it("denies household updates to residents by default", () => {
    expect(
      canAccessResource(resident, "household:update", {
        householdId: "household-001",
      }),
    ).toBe(false);
  });
});

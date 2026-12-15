
import { describe, it, expect } from "vitest";

import {
  AuthorizationService,
  type AuthorizationPrincipal,
  type AuthorizationResource,
} from "../../src/security/authorization.service";

describe("BEAST Authorization Security", () => {
  const service = new AuthorizationService();

  const residentPrincipal: AuthorizationPrincipal = {
    id: "resident-001",
    role: "resident",
    permissions: [],
    organizationIds: [],
    residentId: "resident-001",
  };

  const caseworkerPrincipal: AuthorizationPrincipal = {
    id: "worker-001",
    role: "caseworker",
    permissions: [],
    organizationIds: ["agency-001"],
  };

  const supervisorPrincipal: AuthorizationPrincipal = {
    id: "supervisor-001",
    role: "supervisor",
    permissions: [],
    organizationIds: ["agency-001"],
  };

  const compliancePrincipal: AuthorizationPrincipal = {
    id: "compliance-001",
    role: "compliance_officer",
    permissions: [],
    organizationIds: [],
  };

  const systemAdministrator: AuthorizationPrincipal = {
    id: "admin-001",
    role: "system_administrator",
    permissions: [],
    organizationIds: [],
  };

  const residentResource: AuthorizationResource = {
    id: "resident-001",
    residentId: "resident-001",
    organizationId: undefined,
  };

  const otherResidentResource: AuthorizationResource = {
    id: "resident-002",
    residentId: "resident-002",
    organizationId: undefined,
  };

  const agencyResource: AuthorizationResource = {
    id: "case-001",
    residentId: "resident-001",
    organizationId: "agency-001",
  };

  describe("Resident isolation", () => {
    it("allows residents to access their own resident record", () => {
      expect(
        service.canAccessResource(
          residentPrincipal,
          residentResource,
          "resident:read"
        )
      ).toBe(true);
    });

    it("denies residents access to another resident's record", () => {
      expect(
        service.canAccessResource(
          residentPrincipal,
          otherResidentResource,
          "resident:read"
        )
      ).toBe(false);
    });

    it("denies residents access to agency-only case records", () => {
      expect(
        service.canAccessResource(
          residentPrincipal,
          agencyResource,
          "case:read"
        )
      ).toBe(false);
    });
  });

  describe("Agency boundaries", () => {
    it("allows a caseworker to access an authorized agency resource", () => {
      expect(
        service.canAccessResource(
          caseworkerPrincipal,
          agencyResource,
          "case:read"
        )
      ).toBe(true);
    });

    it("denies a caseworker access to another agency", () => {
      const externalAgencyResource: AuthorizationResource = {
        ...agencyResource,
        organizationId: "agency-002",
      };

      expect(
        service.canAccessResource(
          caseworkerPrincipal,
          externalAgencyResource,
          "case:read"
        )
      ).toBe(false);
    });

    it("does not grant access when an agency identifier is missing", () => {
      const unscopedResource: AuthorizationResource = {
        ...agencyResource,
        organizationId: undefined,
      };

      expect(
        service.canAccessResource(
          caseworkerPrincipal,
          unscopedResource,
          "case:read"
        )
      ).toBe(false);
    });
  });

  describe("Administrative permissions", () => {
    it("allows supervisors to use permitted case-management operations", () => {
      expect(
        service.canAccessResource(
          supervisorPrincipal,
          agencyResource,
          "case:read"
        )
      ).toBe(true);
    });

    it("does not grant compliance officers unrestricted resident access", () => {
      expect(
        service.canAccessResource(
          compliancePrincipal,
          residentResource,
          "resident:read"
        )
      ).toBe(false);
    });

    it("allows system administrators to access an authorized administrative operation", () => {
      expect(
        service.hasPermission(
          systemAdministrator,
          "system:admin"
        )
      ).toBe(true);
    });
  });

  describe("Least privilege", () => {
    it("denies access when the requested permission is unknown", () => {
      expect(
        service.hasPermission(
          residentPrincipal,
          "system:admin" as never
        )
      ).toBe(false);
    });

    it("does not treat an empty permission list as authorization", () => {
      const unprivilegedPrincipal: AuthorizationPrincipal = {
        id: "unknown-001",
        role: "resident",
        permissions: [],
        organizationIds: [],
      };

      expect(
        service.hasPermission(
          unprivilegedPrincipal,
          "resident:read"
        )
      ).toBe(false);
    });

    it("does not allow a resident to cross organization boundaries", () => {
      const resource: AuthorizationResource = {
        id: "case-002",
        residentId: "resident-002",
        organizationId: "agency-002",
      };

      expect(
        service.canAccessResource(
          residentPrincipal,
          resource,
          "case:read"
        )
      ).toBe(false);
    });
  });
});

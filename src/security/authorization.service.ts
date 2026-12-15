
export type SystemRole =
  | "resident"
  | "caseworker"
  | "agency_partner"
  | "supervisor"
  | "compliance_officer"
  | "system_administrator";

export type SystemPermission =
  | "resident:read:own"
  | "resident:read:any"
  | "resident:create"
  | "resident:update:own"
  | "resident:update:any"
  | "household:read:own"
  | "household:read:any"
  | "household:update:own"
  | "household:update:any"
  | "case:read:assigned"
  | "case:read:agency"
  | "case:read:any"
  | "case:create"
  | "case:update:assigned"
  | "case:update:any"
  | "referral:create"
  | "referral:read:assigned"
  | "referral:read:agency"
  | "referral:update:assigned"
  | "organization:read"
  | "organization:manage"
  | "coordination:read:participant"
  | "coordination:manage"
  | "consent:read"
  | "consent:manage:own"
  | "consent:manage:any"
  | "audit:read"
  | "report:read"
  | "user:manage"
  | "system:configure";

export interface AuthorizationPrincipal {
  actorId: string;
  roles: SystemRole[];
  permissions: SystemPermission[];
  organizationIds: string[];
  active: boolean;
}

export interface ResourceAuthorizationContext {
  ownerId?: string;
  assignedActorIds?: string[];
  organizationId?: string;
  participantActorIds?: string[];
}

export interface AuthorizationDecision {
  allowed: boolean;
  reason:
    | "PERMITTED"
    | "INACTIVE_PRINCIPAL"
    | "MISSING_PERMISSION"
    | "RESOURCE_SCOPE_DENIED";
}

const ROLE_PERMISSIONS: Record<
  SystemRole,
  readonly SystemPermission[]
> = {
  resident: [
    "resident:read:own",
    "resident:update:own",
    "household:read:own",
    "household:update:own",
    "consent:read",
    "consent:manage:own",
    "referral:create"
  ],

  caseworker: [
    "resident:read:any",
    "household:read:any",
    "case:read:assigned",
    "case:create",
    "case:update:assigned",
    "referral:read:assigned",
    "referral:update:assigned",
    "organization:read",
    "coordination:read:participant",
    "consent:read"
  ],

  agency_partner: [
    "case:read:agency",
    "referral:read:agency",
    "organization:read",
    "coordination:read:participant"
  ],

  supervisor: [
    "resident:read:any",
    "household:read:any",
    "case:read:agency",
    "case:update:assigned",
    "referral:read:agency",
    "referral:update:assigned",
    "organization:read",
    "coordination:read:participant",
    "coordination:manage",
    "report:read"
  ],

  compliance_officer: [
    "audit:read",
    "report:read",
    "organization:read"
  ],

  system_administrator: [
    "resident:read:any",
    "resident:create",
    "resident:update:any",
    "household:read:any",
    "household:update:any",
    "case:read:any",
    "case:create",
    "case:update:any",
    "referral:create",
    "referral:read:agency",
    "referral:update:assigned",
    "organization:read",
    "organization:manage",
    "coordination:read:participant",
    "coordination:manage",
    "consent:read",
    "consent:manage:any",
    "audit:read",
    "report:read",
    "user:manage",
    "system:configure"
  ]
};

export class AuthorizationService {
  /**
   * Determines whether a principal has a permission.
   * Explicit permissions may supplement role permissions.
   */
  hasPermission(
    principal: AuthorizationPrincipal,
    permission: SystemPermission
  ): boolean {
    if (!principal.active) {
      return false;
    }

    const rolePermissions = principal.roles.flatMap(
      (role) => ROLE_PERMISSIONS[role] ?? []
    );

    return (
      principal.permissions.includes(permission) ||
      rolePermissions.includes(permission)
    );
  }

  /**
   * Checks permission and optional resource ownership.
   */
  authorize(
    principal: AuthorizationPrincipal,
    permission: SystemPermission,
    resource?: ResourceAuthorizationContext
  ): AuthorizationDecision {
    if (!principal.active) {
      return {
        allowed: false,
        reason: "INACTIVE_PRINCIPAL"
      };
    }

    if (!this.hasPermission(principal, permission)) {
      return {
        allowed: false,
        reason: "MISSING_PERMISSION"
      };
    }

    if (!resource) {
      return {
        allowed: true,
        reason: "PERMITTED"
      };
    }

    const isAdministrator =
      principal.roles.includes("system_administrator");

    if (isAdministrator) {
      return {
        allowed: true,
        reason: "PERMITTED"
      };
    }

    const ownResourcePermissions: SystemPermission[] = [
      "resident:read:own",
      "resident:update:own",
      "household:read:own",
      "household:update:own",
      "consent:manage:own"
    ];

    if (ownResourcePermissions.includes(permission)) {
      if (resource.ownerId !== principal.actorId) {
        return {
          allowed: false,
          reason: "RESOURCE_SCOPE_DENIED"
        };
      }
    }

    if (
      permission === "case:read:assigned" ||
      permission === "case:update:assigned" ||
      permission === "referral:read:assigned" ||
      permission === "referral:update:assigned"
    ) {
      const assigned = resource.assignedActorIds ?? [];

      if (!assigned.includes(principal.actorId)) {
        return {
          allowed: false,
          reason: "RESOURCE_SCOPE_DENIED"
        };
      }
    }

    if (
      permission === "case:read:agency" ||
      permission === "referral:read:agency"
    ) {
      if (
        !resource.organizationId ||
        !principal.organizationIds.includes(
          resource.organizationId
        )
      ) {
        return {
          allowed: false,
          reason: "RESOURCE_SCOPE_DENIED"
        };
      }
    }

    if (permission === "coordination:read:participant") {
      const participants = resource.participantActorIds ?? [];

      if (!participants.includes(principal.actorId)) {
        return {
          allowed: false,
          reason: "RESOURCE_SCOPE_DENIED"
        };
      }
    }

    return {
      allowed: true,
      reason: "PERMITTED"
    };
  }

  /**
   * Throws an authorization error for protected operations.
   */
  requirePermission(
    principal: AuthorizationPrincipal,
    permission: SystemPermission,
    resource?: ResourceAuthorizationContext
  ): void {
    const decision = this.authorize(
      principal,
      permission,
      resource
    );

    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason);
    }
  }
}

export class AuthorizationError extends Error {
  constructor(
    public readonly reason: AuthorizationDecision["reason"]
  ) {
    super("Access denied.");
    this.name = "AuthorizationError";
  }
}

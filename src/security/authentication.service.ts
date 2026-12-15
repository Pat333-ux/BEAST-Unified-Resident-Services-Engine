
import {
  createHash,
  randomBytes,
  randomUUID
} from "node:crypto";

export type IdentityStatus =
  | "active"
  | "disabled"
  | "locked";

export interface AuthenticatedIdentity {
  id: string;
  status: IdentityStatus;
  roles: string[];
  permissions: string[];
}

export interface CredentialIdentityProvider {
  /**
   * Delegates credential verification to an approved identity provider.
   * The provider must never return or expose a plaintext password.
   */
  verifyCredentials(
    username: string,
    password: string
  ): Promise<AuthenticatedIdentity | null>;
}

export interface AuthenticationSession {
  id: string;
  actorId: string;
  tokenHash: string;
  roles: string[];
  permissions: string[];
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface SessionRepository {
  create(
    session: AuthenticationSession
  ): Promise<void>;

  findByTokenHash(
    tokenHash: string
  ): Promise<AuthenticationSession | null>;

  revoke(
    sessionId: string,
    revokedAt: string
  ): Promise<void>;

  revokeAllForActor(
    actorId: string,
    revokedAt: string
  ): Promise<void>;
}

export interface AuthenticationResult {
  authenticated: true;
  accessToken: string;
  tokenType: "Bearer";
  expiresAt: string;
  identity: {
    id: string;
    roles: string[];
    permissions: string[];
  };
}

export interface SessionAuthenticationResult {
  authenticated: true;
  sessionId: string;
  actorId: string;
  roles: string[];
  permissions: string[];
}

export interface AuthenticationConfiguration {
  sessionLifetimeMinutes: number;
  maximumUsernameLength: number;
  maximumPasswordLength: number;
}

const DEFAULT_CONFIGURATION: AuthenticationConfiguration = {
  sessionLifetimeMinutes: 30,
  maximumUsernameLength: 254,
  maximumPasswordLength: 1024
};

const TOKEN_BYTES = 32;

function hashToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

function validateCredentialInput(
  username: string,
  password: string,
  config: AuthenticationConfiguration
): void {
  if (
    typeof username !== "string" ||
    username.trim().length === 0 ||
    username.length > config.maximumUsernameLength
  ) {
    throw new Error("Invalid authentication credentials.");
  }

  if (
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > config.maximumPasswordLength
  ) {
    throw new Error("Invalid authentication credentials.");
  }
}

function validateConfiguration(
  config: AuthenticationConfiguration
): void {
  if (
    !Number.isInteger(config.sessionLifetimeMinutes) ||
    config.sessionLifetimeMinutes < 5 ||
    config.sessionLifetimeMinutes > 1440
  ) {
    throw new Error(
      "Session lifetime must be between 5 and 1440 minutes."
    );
  }
}

export class AuthenticationService {
  private readonly config: AuthenticationConfiguration;

  constructor(
    private readonly identityProvider: CredentialIdentityProvider,
    private readonly sessions: SessionRepository,
    configuration: Partial<AuthenticationConfiguration> = {}
  ) {
    this.config = {
      ...DEFAULT_CONFIGURATION,
      ...configuration
    };

    validateConfiguration(this.config);
  }

  /**
   * Authenticates a user and creates an opaque application session.
   */
  async login(
    username: string,
    password: string
  ): Promise<AuthenticationResult> {
    validateCredentialInput(username, password, this.config);

    const identity =
      await this.identityProvider.verifyCredentials(
        username.trim(),
        password
      );

    if (!identity || identity.status !== "active") {
      throw new Error("Invalid authentication credentials.");
    }

    if (
      !identity.id ||
      !Array.isArray(identity.roles) ||
      !Array.isArray(identity.permissions)
    ) {
      throw new Error("Identity provider returned an invalid identity.");
    }

    const accessToken = randomBytes(TOKEN_BYTES).toString("base64url");

    const createdAt = new Date();
    const expiresAt = new Date(
      createdAt.getTime() +
        this.config.sessionLifetimeMinutes * 60 * 1000
    );

    const session: AuthenticationSession = {
      id: randomUUID(),
      actorId: identity.id,
      tokenHash: hashToken(accessToken),
      roles: [...identity.roles],
      permissions: [...identity.permissions],
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      revokedAt: null
    };

    await this.sessions.create(session);

    return {
      authenticated: true,
      accessToken,
      tokenType: "Bearer",
      expiresAt: session.expiresAt,
      identity: {
        id: identity.id,
        roles: [...identity.roles],
        permissions: [...identity.permissions]
      }
    };
  }

  /**
   * Validates an opaque bearer token against the session repository.
   */
  async authenticate(
    accessToken: string
  ): Promise<SessionAuthenticationResult> {
    if (
      typeof accessToken !== "string" ||
      accessToken.length < 20 ||
      accessToken.length > 512
    ) {
      throw new Error("Invalid or expired session.");
    }

    const session = await this.sessions.findByTokenHash(
      hashToken(accessToken)
    );

    if (!session || session.revokedAt !== null) {
      throw new Error("Invalid or expired session.");
    }

    const now = Date.now();
    const expiration = Date.parse(session.expiresAt);

    if (
      !Number.isFinite(expiration) ||
      expiration <= now
    ) {
      throw new Error("Invalid or expired session.");
    }

    return {
      authenticated: true,
      sessionId: session.id,
      actorId: session.actorId,
      roles: [...session.roles],
      permissions: [...session.permissions]
    };
  }

  /**
   * Revokes one session.
   */
  async logout(sessionId: string): Promise<void> {
    if (
      typeof sessionId !== "string" ||
      sessionId.trim().length === 0
    ) {
      throw new Error("A valid session ID is required.");
    }

    await this.sessions.revoke(
      sessionId,
      new Date().toISOString()
    );
  }

  /**
   * Revokes every active session belonging to an identity.
   * Useful for account compromise response and administrator actions.
   */
  async logoutAll(actorId: string): Promise<void> {
    if (
      typeof actorId !== "string" ||
      actorId.trim().length === 0
    ) {
      throw new Error("A valid actor ID is required.");
    }

    await this.sessions.revokeAllForActor(
      actorId,
      new Date().toISOString()
    );
  }
}


import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";

export type IntegrationStatus =
  | "active"
  | "disabled"
  | "maintenance";

export type IntegrationMethod = "GET" | "POST" | "PUT" | "PATCH";

export interface IntegrationDefinition {
  id: string;
  name: string;
  baseUrl: string;
  status: IntegrationStatus;
  allowedMethods: IntegrationMethod[];
  allowedPaths: string[];
  secretEnvironmentVariable: string;
  timeoutMs: number;
}

export interface IntegrationRequest {
  integrationId: string;
  method: IntegrationMethod;
  path: string;
  body?: Record<string, unknown>;
  correlationId?: string;
}

export interface IntegrationResponse<T = unknown> {
  success: boolean;
  integrationId: string;
  correlationId: string;
  statusCode: number;
  data: T | null;
  error: string | null;
  completedAt: string;
}

export interface IntegrationAuditService {
  record(event: {
    actorId: string;
    action: string;
    entityType: "integration";
    entityId: string;
    metadata: Record<string, unknown>;
  }): Promise<unknown>;
}

export interface IntegrationRegistry {
  getById(id: string): Promise<IntegrationDefinition | null>;
}

export interface IntegrationGatewayConfiguration {
  maximumResponseBytes: number;
  maximumRequestBytes: number;
  defaultTimeoutMs: number;
}

const DEFAULT_CONFIGURATION: IntegrationGatewayConfiguration = {
  maximumResponseBytes: 1_000_000,
  maximumRequestBytes: 100_000,
  defaultTimeoutMs: 10_000
};

function isPrivateOrUnsafeHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();

  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    host.endsWith(".local") ||
    host === "0.0.0.0"
  );
}

function validateBaseUrl(value: string): URL {
  const url = new URL(value);

  if (url.protocol !== "https:") {
    throw new Error("Integrations must use HTTPS.");
  }

  if (
    isPrivateOrUnsafeHostname(url.hostname) ||
    url.username ||
    url.password
  ) {
    throw new Error("Integration endpoint is not permitted.");
  }

  return url;
}

function validatePath(
  path: string,
  allowedPaths: string[]
): boolean {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("..") ||
    path.includes("\\") ||
    path.includes("?") ||
    path.includes("#")
  ) {
    return false;
  }

  return allowedPaths.some((allowed) => {
    if (allowed.endsWith("/*")) {
      const prefix = allowed.slice(0, -1);
      return path.startsWith(prefix);
    }

    return path === allowed;
  });
}

function verifySignature(
  body: string,
  signature: string,
  secret: string
): boolean {
  const expected = createHmac("sha256", secret)
    .update(body)
    .digest();

  let received: Buffer;

  try {
    received = Buffer.from(signature, "hex");
  } catch {
    return false;
  }

  if (received.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(expected, received);
}

export class IntegrationGatewayService {
  private readonly config: IntegrationGatewayConfiguration;

  constructor(
    private readonly registry: IntegrationRegistry,
    private readonly audit: IntegrationAuditService,
    configuration: Partial<IntegrationGatewayConfiguration> = {}
  ) {
    this.config = {
      ...DEFAULT_CONFIGURATION,
      ...configuration
    };
  }

  async execute(
    actorId: string,
    request: IntegrationRequest
  ): Promise<IntegrationResponse> {
    const correlationId =
      request.correlationId ?? randomUUID();

    const completedAt = () => new Date().toISOString();

    if (!actorId || actorId.trim().length === 0) {
      throw new Error("Authenticated actor is required.");
    }

    const definition = await this.registry.getById(
      request.integrationId
    );

    if (!definition || definition.status !== "active") {
      throw new Error("Integration is unavailable.");
    }

    if (!definition.allowedMethods.includes(request.method)) {
      throw new Error("Integration method is not authorized.");
    }

    if (
      !validatePath(request.path, definition.allowedPaths)
    ) {
      throw new Error("Integration path is not authorized.");
    }

    const baseUrl = validateBaseUrl(definition.baseUrl);

    const targetUrl = new URL(request.path, baseUrl);

    if (targetUrl.origin !== baseUrl.origin) {
      throw new Error("Integration destination is not authorized.");
    }

    const secret = process.env[
      definition.secretEnvironmentVariable
    ];

    if (!secret) {
      throw new Error("Integration credentials are unavailable.");
    }

    const body = request.body
      ? JSON.stringify(request.body)
      : "";

    if (
      Buffer.byteLength(body, "utf8") >
      this.config.maximumRequestBytes
    ) {
      throw new Error("Integration request is too large.");
    }

    const timeoutMs = Math.min(
      definition.timeoutMs || this.config.defaultTimeoutMs,
      30_000
    );

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      timeoutMs
    );

    let statusCode = 502;
    let responseData: unknown = null;
    let error: string | null = null;

    try {
      const response = await fetch(targetUrl, {
        method: request.method,
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Authorization": `Bearer ${secret}`,
          "X-Correlation-ID": correlationId
        },
        body: request.method === "GET" ? undefined : body,
        signal: controller.signal,
        redirect: "error"
      });

      statusCode = response.status;

      const contentLength = Number(
        response.headers.get("content-length") ?? 0
      );

      if (
        contentLength > this.config.maximumResponseBytes
      ) {
        throw new Error("Integration response is too large.");
      }

      const responseText = await response.text();

      if (
        Buffer.byteLength(responseText, "utf8") >
        this.config.maximumResponseBytes
      ) {
        throw new Error("Integration response is too large.");
      }

      if (responseText.length > 0) {
        try {
          responseData = JSON.parse(responseText);
        } catch {
          throw new Error("Integration returned invalid JSON.");
        }
      }

      if (!response.ok) {
        error = "External integration returned an unsuccessful response.";
        responseData = null;
      }
    } catch {
      error = "Integration request failed.";
      responseData = null;
    } finally {
      clearTimeout(timeout);
    }

    await this.audit.record({
      actorId,
      action: "integration.request.completed",
      entityType: "integration",
      entityId: definition.id,
      metadata: {
        correlationId,
        method: request.method,
        success: error === null,
        statusCode
      }
    });

    return {
      success: error === null,
      integrationId: definition.id,
      correlationId,
      statusCode,
      data: responseData,
      error,
      completedAt: completedAt()
    };
  }
}

/**
 * Optional webhook signature helper.
 * Verify the exact raw request body before parsing or processing it.
 */
export const IntegrationWebhookSecurity = {
  verifySignature
};

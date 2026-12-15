
import { z } from "zod";

const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    PORT: z.coerce.number().int().min(1).max(65535).default(3000),

    HOST: z.string().min(1).default("0.0.0.0"),

    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),

    DATABASE_URL: z
      .string()
      .url()
      .refine(
        (value) =>
          value.startsWith("postgresql://") ||
          value.startsWith("postgres://"),
        "DATABASE_URL must use PostgreSQL."
      ),

    APP_SESSION_SECRET: z.string().optional(),

    SESSION_LIFETIME_MINUTES: z.coerce
      .number()
      .int()
      .min(5)
      .max(1440)
      .default(60),

    FIELD_ENCRYPTION_KEY: z.string().optional(),

    CORS_ORIGINS: z.string().default(""),

    TRUST_PROXY: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),

    RATE_LIMIT_MAX: z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .default(100),

    RATE_LIMIT_WINDOW_SECONDS: z.coerce
      .number()
      .int()
      .min(1)
      .max(3600)
      .default(60),

    INTEGRATIONS_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),

    INTEGRATION_ALLOWED_HOSTS: z.string().default(""),

    INTEGRATION_REQUEST_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(120000)
      .default(15000),

    MAX_INTEGRATION_RESPONSE_BYTES: z.coerce
      .number()
      .int()
      .min(1024)
      .max(10485760)
      .default(1048576),
  })
  .superRefine((config, context) => {
    if (config.NODE_ENV === "production") {
      if (
        !config.APP_SESSION_SECRET ||
        config.APP_SESSION_SECRET.length < 32
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["APP_SESSION_SECRET"],
          message:
            "Production requires an APP_SESSION_SECRET of at least 32 characters.",
        });
      }

      if (!config.FIELD_ENCRYPTION_KEY) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["FIELD_ENCRYPTION_KEY"],
          message:
            "Production requires a field-encryption key supplied through a secure secret manager.",
        });
      }

      if (!config.CORS_ORIGINS.trim()) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["CORS_ORIGINS"],
          message:
            "Production requires explicitly configured CORS origins.",
        });
      }

      if (
        config.INTEGRATIONS_ENABLED &&
        !config.INTEGRATION_ALLOWED_HOSTS.trim()
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["INTEGRATION_ALLOWED_HOSTS"],
          message:
            "Enabled integrations require an explicit host allowlist.",
        });
      }
    }
  });

export type EnvironmentConfig = z.infer<typeof environmentSchema>;

export function loadEnvironmentConfig(
  source: Record<string, string | undefined> = process.env
): EnvironmentConfig {
  const result = environmentSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => {
        const field = issue.path.join(".") || "environment";
        return `${field}: ${issue.message}`;
      })
      .join("\n");

    throw new Error(
      `BEAST Resident Services configuration is invalid:\n${details}`
    );
  }

  const config = result.data;

  const corsOrigins = config.CORS_ORIGINS
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  for (const origin of corsOrigins) {
    let parsed: URL;

    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid CORS origin: ${origin}`);
    }

    if (
      parsed.origin !== origin ||
      (config.NODE_ENV === "production" &&
        parsed.protocol !== "https:")
    ) {
      throw new Error(
        `Unsafe or invalid CORS origin: ${origin}`
      );
    }
  }

  const allowedHosts = config.INTEGRATION_ALLOWED_HOSTS
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);

  if (
    allowedHosts.some(
      (host) =>
        host.includes("/") ||
        host.includes("@") ||
        host.includes(":") ||
        host === "*" ||
        host.includes(" ")
    )
  ) {
    throw new Error(
      "Integration allowlist must contain hostnames only, without wildcards, paths, credentials, or ports."
    );
  }

  if (config.FIELD_ENCRYPTION_KEY) {
    const decoded = Buffer.from(
      config.FIELD_ENCRYPTION_KEY,
      "base64"
    );

    if (
      decoded.length !== 32 ||
      decoded.toString("base64") !==
        config.FIELD_ENCRYPTION_KEY
    ) {
      throw new Error(
        "FIELD_ENCRYPTION_KEY must be a valid base64-encoded 32-byte key."
      );
    }
  }

  return {
    ...config,
    CORS_ORIGINS: corsOrigins.join(","),
    INTEGRATION_ALLOWED_HOSTS: allowedHosts.join(","),
  };
}

let cachedConfig: EnvironmentConfig | undefined;

export function getEnvironmentConfig(): EnvironmentConfig {
  if (!cachedConfig) {
    cachedConfig = loadEnvironmentConfig();
  }

  return cachedConfig;
}


import type { PrismaClient } from "@prisma/client";

import {
  getPrismaModelNames,
  getPrismaDelegateName,
  hasPrismaModel,
  type PrismaModelName,
} from "./database.model-map.js";

export interface ModelValidationIssue {
  model: PrismaModelName;
  delegate: string;
  message: string;
}

export interface ModelValidationResult {
  valid: boolean;
  checkedCount: number;
  availableModels: PrismaModelName[];
  missingModels: PrismaModelName[];
  issues: ModelValidationIssue[];
  checkedAt: string;
}

export interface ModelValidationOptions {
  requiredModels?: PrismaModelName[];
  failFast?: boolean;
}

const DEFAULT_REQUIRED_MODELS: PrismaModelName[] = [
  "resident",
  "household",
  "householdMember",
  "benefit",
  "referral",
  "agency",
  "service",
  "caseRecord",
  "auditEvent",
  "document",
  "notification",
];

export class PrismaModelValidationError extends Error {
  readonly result: ModelValidationResult;

  constructor(result: ModelValidationResult) {
    super(
      `Prisma model validation failed. Missing models: ${
        result.missingModels.join(", ")
      }`,
    );

    this.name = "PrismaModelValidationError";
    this.result = result;
  }
}

/**
 * Validates that all required Prisma delegates exist.
 *
 * This checks the generated client interface only.
 * It does not verify database connectivity or table existence.
 */
export function validatePrismaModels(
  client: PrismaClient,
  options: ModelValidationOptions = {},
): ModelValidationResult {
  const requiredModels =
    options.requiredModels ?? DEFAULT_REQUIRED_MODELS;

  const availableModels: PrismaModelName[] = [];
  const missingModels: PrismaModelName[] = [];
  const issues: ModelValidationIssue[] = [];

  for (const model of requiredModels) {
    const delegate = getPrismaDelegateName(model);

    if (hasPrismaModel(client, model)) {
      availableModels.push(model);
      continue;
    }

    missingModels.push(model);

    issues.push({
      model,
      delegate,
      message:
        `Prisma delegate "${delegate}" is missing. ` +
        "Regenerate Prisma Client and verify schema alignment.",
    });
  }

  const result: ModelValidationResult = {
    valid: missingModels.length === 0,
    checkedCount: requiredModels.length,
    availableModels,
    missingModels,
    issues,
    checkedAt: new Date().toISOString(),
  };

  if (!result.valid && options.failFast) {
    throw new PrismaModelValidationError(result);
  }

  return result;
}

/**
 * Validates all models registered in the model map.
 */
export function validateAllPrismaModels(
  client: PrismaClient,
  failFast = false,
): ModelValidationResult {
  return validatePrismaModels(client, {
    requiredModels: getPrismaModelNames(),
    failFast,
  });
}

/**
 * Creates a startup validation function.
 *
 * Call this from application initialization after Prisma Client
 * has been generated and before database-dependent services start.
 */
export function createPrismaModelStartupCheck(
  client: PrismaClient,
): () => ModelValidationResult {
  return () => {
    return validateAllPrismaModels(client, true);
  };
}

/**
 * Formats a validation result for application logs.
 *
 * Avoid logging resident records, benefit details, or other PII.
 */
export function formatModelValidationResult(
  result: ModelValidationResult,
): string {
  const status = result.valid ? "PASS" : "FAIL";

  const lines = [
    `[DATABASE MODEL VALIDATION: ${status}]`,
    `Checked models: ${result.checkedCount}`,
    `Available models: ${result.availableModels.length}`,
    `Missing models: ${result.missingModels.length}`,
    `Checked at: ${result.checkedAt}`,
  ];

  for (const issue of result.issues) {
    lines.push(
      `- ${issue.model}: ${issue.message}`,
    );
  }

  return lines.join("\n");
}


/**
 * BEAST Unified Resident Services Engine
 * Phase 8: Resident Services Workflow Integration
 *
 * File: src/workflows/workflow.validation.ts
 *
 * Validates workflow inputs at the application boundary.
 */

import {
  WORKFLOW_STATUSES,
  type CreateWorkflowInput,
  type TransitionWorkflowInput,
  type WorkflowActor,
  type WorkflowPriority,
  type WorkflowStatus,
} from "./workflow.types";

const VALID_PRIORITIES: readonly WorkflowPriority[] = [
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
];

const VALID_ACTOR_TYPES = [
  "RESIDENT",
  "STAFF",
  "AGENCY",
  "SYSTEM",
] as const;

export interface WorkflowValidationIssue {
  field: string;
  message: string;
}

export interface WorkflowValidationResult {
  valid: boolean;
  issues: WorkflowValidationIssue[];
}

function addIssue(
  issues: WorkflowValidationIssue[],
  field: string,
  message: string,
): void {
  issues.push({ field, message });
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

function validatePriority(
  value: unknown,
  field: string,
  issues: WorkflowValidationIssue[],
): void {
  if (
    typeof value !== "string" ||
    !VALID_PRIORITIES.includes(value as WorkflowPriority)
  ) {
    addIssue(issues, field, "Priority is not valid.");
  }
}

export function validateWorkflowStatus(
  value: unknown,
): value is WorkflowStatus {
  return (
    typeof value === "string" &&
    WORKFLOW_STATUSES.includes(value as WorkflowStatus)
  );
}

export function validateWorkflowActor(
  actor: unknown,
): WorkflowValidationResult {
  const issues: WorkflowValidationIssue[] = [];

  if (!actor || typeof actor !== "object") {
    addIssue(issues, "actor", "Actor information is required.");

    return { valid: false, issues };
  }

  const candidate = actor as Partial<WorkflowActor>;

  if (!isNonEmptyString(candidate.id)) {
    addIssue(issues, "actor.id", "Actor ID is required.");
  }

  if (
    typeof candidate.type !== "string" ||
    !VALID_ACTOR_TYPES.includes(
      candidate.type as (typeof VALID_ACTOR_TYPES)[number],
    )
  ) {
    addIssue(issues, "actor.type", "Actor type is not valid.");
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function validateCreateWorkflowInput(
  input: unknown,
): WorkflowValidationResult {
  const issues: WorkflowValidationIssue[] = [];

  if (!input || typeof input !== "object") {
    addIssue(issues, "input", "Workflow input is required.");

    return { valid: false, issues };
  }

  const candidate = input as Partial<CreateWorkflowInput>;

  if (!isNonEmptyString(candidate.residentId)) {
    addIssue(issues, "residentId", "Resident ID is required.");
  }

  if (
    candidate.householdId !== undefined &&
    !isNonEmptyString(candidate.householdId)
  ) {
    addIssue(issues, "householdId", "Household ID must be a valid string.");
  }

  if (
    candidate.priority !== undefined
  ) {
    validatePriority(candidate.priority, "priority", issues);
  }

  if (!isNonEmptyString(candidate.source)) {
    addIssue(issues, "source", "Workflow source is required.");
  }

  if (!isNonEmptyString(candidate.correlationId)) {
    addIssue(
      issues,
      "correlationId",
      "Correlation ID is required.",
    );
  }

  if (
    candidate.initialNeeds !== undefined &&
    !Array.isArray(candidate.initialNeeds)
  ) {
    addIssue(
      issues,
      "initialNeeds",
      "Initial needs must be an array.",
    );
  }

  if (Array.isArray(candidate.initialNeeds)) {
    candidate.initialNeeds.forEach((need, index) => {
      if (!need || typeof need !== "object") {
        addIssue(
          issues,
          `initialNeeds.${index}`,
          "Need must be an object.",
        );
        return;
      }

      if (!isNonEmptyString(need.category)) {
        addIssue(
          issues,
          `initialNeeds.${index}.category`,
          "Need category is required.",
        );
      }

      if (!isNonEmptyString(need.description)) {
        addIssue(
          issues,
          `initialNeeds.${index}.description`,
          "Need description is required.",
        );
      }

      validatePriority(
        need.priority,
        `initialNeeds.${index}.priority`,
        issues,
      );

      if (typeof need.residentReported !== "boolean") {
        addIssue(
          issues,
          `initialNeeds.${index}.residentReported`,
          "Resident-reported flag must be a boolean.",
        );
      }
    });
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function validateTransitionWorkflowInput(
  input: unknown,
): WorkflowValidationResult {
  const issues: WorkflowValidationIssue[] = [];

  if (!input || typeof input !== "object") {
    addIssue(issues, "input", "Transition input is required.");

    return { valid: false, issues };
  }

  const candidate = input as Partial<TransitionWorkflowInput>;

  if (!isNonEmptyString(candidate.workflowId)) {
    addIssue(issues, "workflowId", "Workflow ID is required.");
  }

  if (!validateWorkflowStatus(candidate.toStatus)) {
    addIssue(issues, "toStatus", "Target workflow status is invalid.");
  }

  if (!candidate.actor) {
    addIssue(issues, "actor", "Transition actor is required.");
  } else {
    const actorResult = validateWorkflowActor(candidate.actor);

    issues.push(...actorResult.issues);
  }

  if (!isNonEmptyString(candidate.correlationId)) {
    addIssue(
      issues,
      "correlationId",
      "Correlation ID is required.",
    );
  }

  if (
    candidate.reason !== undefined &&
    typeof candidate.reason !== "string"
  ) {
    addIssue(issues, "reason", "Transition reason must be a string.");
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function validateWorkflowDate(
  value: unknown,
  field = "date",
): WorkflowValidationResult {
  const issues: WorkflowValidationIssue[] = [];

  if (!isValidDate(value)) {
    addIssue(issues, field, "A valid Date value is required.");
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

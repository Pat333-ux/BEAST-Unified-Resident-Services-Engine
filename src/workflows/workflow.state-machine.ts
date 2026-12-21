
/**
 * BEAST Unified Resident Services Engine
 * Phase 8: Resident Services Workflow Integration
 *
 * File: src/workflows/workflow.state-machine.ts
 *
 * Defines permitted resident workflow state transitions.
 */

import type { WorkflowStatus } from "./workflow.types";

export type WorkflowTransitionMap = Readonly<
  Record<WorkflowStatus, readonly WorkflowStatus[]>
>;

export const WORKFLOW_TRANSITIONS: WorkflowTransitionMap = {
  DRAFT: ["SUBMITTED", "CLOSED"],

  SUBMITTED: ["VALIDATING", "NEEDS_REVIEW", "CLOSED"],

  VALIDATING: [
    "NEEDS_REVIEW",
    "READY_FOR_COORDINATION",
    "WAITING_ON_RESIDENT",
    "CLOSED",
  ],

  NEEDS_REVIEW: [
    "VALIDATING",
    "READY_FOR_COORDINATION",
    "WAITING_ON_RESIDENT",
    "CLOSED",
  ],

  READY_FOR_COORDINATION: [
    "IN_PROGRESS",
    "WAITING_ON_AGENCY",
    "WAITING_ON_RESIDENT",
    "CLOSED",
  ],

  IN_PROGRESS: [
    "WAITING_ON_RESIDENT",
    "WAITING_ON_AGENCY",
    "RESOLVED",
    "NEEDS_REVIEW",
    "CLOSED",
  ],

  WAITING_ON_RESIDENT: [
    "IN_PROGRESS",
    "NEEDS_REVIEW",
    "CLOSED",
  ],

  WAITING_ON_AGENCY: [
    "IN_PROGRESS",
    "NEEDS_REVIEW",
    "RESOLVED",
    "CLOSED",
  ],

  RESOLVED: ["CLOSED", "REOPENED"],

  CLOSED: ["REOPENED"],

  REOPENED: [
    "NEEDS_REVIEW",
    "READY_FOR_COORDINATION",
    "IN_PROGRESS",
    "WAITING_ON_RESIDENT",
    "WAITING_ON_AGENCY",
    "CLOSED",
  ],
};

export interface WorkflowTransitionValidation {
  allowed: boolean;
  fromStatus: WorkflowStatus;
  toStatus: WorkflowStatus;
  reason?: string;
}

export function canTransitionWorkflow(
  fromStatus: WorkflowStatus,
  toStatus: WorkflowStatus,
): boolean {
  return WORKFLOW_TRANSITIONS[fromStatus].includes(toStatus);
}

export function validateWorkflowTransition(
  fromStatus: WorkflowStatus,
  toStatus: WorkflowStatus,
): WorkflowTransitionValidation {
  const allowed = canTransitionWorkflow(fromStatus, toStatus);

  return {
    allowed,
    fromStatus,
    toStatus,
    ...(allowed
      ? {}
      : {
          reason:
            `Transition from ${fromStatus} to ${toStatus} is not permitted.`,
        }),
  };
}

export function assertWorkflowTransition(
  fromStatus: WorkflowStatus,
  toStatus: WorkflowStatus,
): void {
  const validation = validateWorkflowTransition(
    fromStatus,
    toStatus,
  );

  if (!validation.allowed) {
    throw new Error(validation.reason);
  }
}

export function getAllowedWorkflowTransitions(
  status: WorkflowStatus,
): readonly WorkflowStatus[] {
  return WORKFLOW_TRANSITIONS[status];
}

export function isTerminalWorkflowStatus(
  status: WorkflowStatus,
): boolean {
  return (
    status === "CLOSED" ||
    status === "RESOLVED"
  );
}

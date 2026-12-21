
/**
 * BEAST Unified Resident Services Engine
 * Phase 8: Resident Services Workflow Integration
 *
 * File: src/workflows/workflow.repository.ts
 *
 * Defines the persistence contract for resident workflows.
 *
 * This file contains interfaces only. It does not implement database
 * operations or establish authorization.
 */

import type {
  CreateWorkflowInput,
  ResidentWorkflow,
  TransitionWorkflowInput,
  WorkflowId,
  WorkflowListFilters,
  WorkflowProgress,
  WorkflowRepositoryContract,
  WorkflowTransition,
} from "./workflow.types";

export interface WorkflowUpdateInput {
  priority?: ResidentWorkflow["priority"];
  needs?: ResidentWorkflow["needs"];
  milestones?: ResidentWorkflow["milestones"];
  assignedAgencyIds?: ResidentWorkflow["assignedAgencyIds"];
}

export interface WorkflowTransitionRecordInput {
  workflowId: WorkflowId;
  fromStatus: ResidentWorkflow["status"];
  toStatus: ResidentWorkflow["status"];
  actorId: string;
  actorType: WorkflowTransition["actor"]["type"];
  reason?: string;
  correlationId: string;
  occurredAt: Date;
}

export interface WorkflowRepository
  extends WorkflowRepositoryContract {
  createWorkflow(
    input: CreateWorkflowInput,
  ): Promise<ResidentWorkflow>;

  getWorkflow(
    workflowId: WorkflowId,
  ): Promise<ResidentWorkflow | null>;

  listWorkflows(
    filters?: WorkflowListFilters,
  ): Promise<ResidentWorkflow[]>;

  updateWorkflow(
    workflowId: WorkflowId,
    updates: WorkflowUpdateInput,
  ): Promise<ResidentWorkflow>;

  appendTransition(
    transition: WorkflowTransitionRecordInput,
  ): Promise<void>;

  getWorkflowProgress(
    workflowId: WorkflowId,
  ): Promise<WorkflowProgress | null>;

  findByCorrelationId(
    correlationId: string,
  ): Promise<ResidentWorkflow | null>;
}

export interface WorkflowRepositoryTransaction {
  workflows: WorkflowRepository;

  commit(): Promise<void>;

  rollback(): Promise<void>;
}

export interface WorkflowRepositoryProvider {
  executeInTransaction<T>(
    operation: (
      repository: WorkflowRepository,
    ) => Promise<T>,
  ): Promise<T>;
}

export type {
  CreateWorkflowInput,
  ResidentWorkflow,
  TransitionWorkflowInput,
  WorkflowId,
  WorkflowListFilters,
  WorkflowProgress,
  WorkflowTransition,
};


/**
 * BEAST Unified Resident Services Engine
 * Phase 8: Resident Services Workflow Integration
 *
 * File: src/workflows/workflow.types.ts
 *
 * Defines the shared domain contracts for resident workflows.
 *
 * These types describe application-level workflow data. They do not
 * independently enforce authorization, eligibility, or data security.
 */

export const WORKFLOW_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "VALIDATING",
  "NEEDS_REVIEW",
  "READY_FOR_COORDINATION",
  "IN_PROGRESS",
  "WAITING_ON_RESIDENT",
  "WAITING_ON_AGENCY",
  "RESOLVED",
  "CLOSED",
  "REOPENED",
] as const;

export type WorkflowStatus =
  (typeof WORKFLOW_STATUSES)[number];

export type WorkflowId = string;
export type ResidentId = string;
export type HouseholdId = string;
export type AgencyId = string;
export type CaseId = string;

export type WorkflowPriority =
  | "LOW"
  | "NORMAL"
  | "HIGH"
  | "URGENT";

export type WorkflowActorType =
  | "RESIDENT"
  | "STAFF"
  | "AGENCY"
  | "SYSTEM";

export interface WorkflowActor {
  id: string;
  type: WorkflowActorType;
  displayName?: string;
}

export interface WorkflowMetadata {
  correlationId: string;
  source: string;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

export interface WorkflowNeed {
  id: string;
  category: string;
  description: string;
  priority: WorkflowPriority;
  residentReported: boolean;
  status:
    | "IDENTIFIED"
    | "UNDER_REVIEW"
    | "REFERRED"
    | "IN_PROGRESS"
    | "ADDRESSED"
    | "UNRESOLVED";
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkflowMilestone {
  id: string;
  name: string;
  description?: string;
  status:
    | "NOT_STARTED"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "BLOCKED"
    | "CANCELLED";
  dueAt?: Date;
  completedAt?: Date;
}

export interface WorkflowTransition {
  id: string;
  workflowId: WorkflowId;
  fromStatus: WorkflowStatus;
  toStatus: WorkflowStatus;
  actor: WorkflowActor;
  reason?: string;
  correlationId: string;
  occurredAt: Date;
}

export interface ResidentWorkflow {
  id: WorkflowId;
  residentId: ResidentId;
  householdId?: HouseholdId;
  status: WorkflowStatus;
  priority: WorkflowPriority;
  needs: WorkflowNeed[];
  milestones: WorkflowMilestone[];
  assignedAgencyIds: AgencyId[];
  relatedCaseIds: CaseId[];
  transitions: WorkflowTransition[];
  metadata: WorkflowMetadata;
  submittedAt?: Date;
  resolvedAt?: Date;
  closedAt?: Date;
}

export interface CreateWorkflowInput {
  residentId: ResidentId;
  householdId?: HouseholdId;
  priority?: WorkflowPriority;
  initialNeeds?: Array<
    Pick<
      WorkflowNeed,
      "category" | "description" | "priority" | "residentReported"
    >
  >;
  source: string;
  correlationId: string;
}

export interface TransitionWorkflowInput {
  workflowId: WorkflowId;
  toStatus: WorkflowStatus;
  actor: WorkflowActor;
  reason?: string;
  correlationId: string;
}

export interface WorkflowProgress {
  workflowId: WorkflowId;
  status: WorkflowStatus;
  completedMilestones: number;
  totalMilestones: number;
  outstandingNeeds: number;
  waitingFor:
    | "NONE"
    | "RESIDENT"
    | "AGENCY"
    | "INTERNAL_REVIEW";
  lastUpdatedAt: Date;
}

export interface WorkflowResult<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface WorkflowListFilters {
  residentId?: ResidentId;
  householdId?: HouseholdId;
  status?: WorkflowStatus;
  priority?: WorkflowPriority;
  assignedAgencyId?: AgencyId;
  createdAfter?: Date;
  createdBefore?: Date;
}

export interface WorkflowRepositoryContract {
  create(input: CreateWorkflowInput): Promise<ResidentWorkflow>;

  findById(id: WorkflowId): Promise<ResidentWorkflow | null>;

  findMany(
    filters?: WorkflowListFilters,
  ): Promise<ResidentWorkflow[]>;

  update(
    id: WorkflowId,
    updates: Partial<
      Pick<
        ResidentWorkflow,
        "priority" | "needs" | "milestones" | "assignedAgencyIds"
      >
    >,
  ): Promise<ResidentWorkflow>;

  recordTransition(
    transition: WorkflowTransition,
  ): Promise<void>;
}


import type {
  CaseRecord,
  ServiceReferral,
  ServiceRequest
} from "../domain/models";

export interface ResidentDashboardRepository {
  getResidentProfile(
    residentId: string
  ): Promise<{
    id: string;
    displayName: string;
    status: string;
  } | null>;

  getServiceRequests(
    residentId: string
  ): Promise<ServiceRequest[]>;

  getReferrals(
    residentId: string
  ): Promise<ServiceReferral[]>;

  getCases(
    residentId: string
  ): Promise<CaseRecord[]>;

  getUpcomingAppointments(
    residentId: string
  ): Promise<DashboardAppointment[]>;

  getPendingActions(
    residentId: string
  ): Promise<DashboardAction[]>;
}

export interface DashboardAppointment {
  id: string;
  title: string;
  scheduledAt: string;
  status: string;
  organizationName?: string;
}

export interface DashboardAction {
  id: string;
  title: string;
  description: string;
  dueAt: string | null;
  priority: "low" | "normal" | "high" | "urgent";
  status: "pending" | "completed";
  actionUrl?: string;
}

export interface DashboardSummary {
  openServiceRequests: number;
  activeReferrals: number;
  activeCases: number;
  pendingActions: number;
  overdueActions: number;
  upcomingAppointments: number;
}

export interface DashboardServiceRequest {
  id: string;
  category: string;
  status: string;
  priority: string;
  createdAt: string;
}

export interface DashboardReferral {
  id: string;
  status: string;
  createdAt: string;
  organizationId: string;
}

export interface DashboardCase {
  id: string;
  status: string;
  priority: string;
  openedAt: string;
  assignedTo: string | null;
}

export interface ResidentDashboard {
  resident: {
    id: string;
    displayName: string;
    status: string;
  };

  summary: DashboardSummary;

  serviceRequests: DashboardServiceRequest[];
  referrals: DashboardReferral[];
  cases: DashboardCase[];
  upcomingAppointments: DashboardAppointment[];
  pendingActions: DashboardAction[];

  generatedAt: string;
}

export interface DashboardAccessVerifier {
  canViewResidentDashboard(
    actorId: string,
    residentId: string
  ): Promise<boolean>;
}

export interface DashboardAuditService {
  record(event: {
    actorId: string;
    action: string;
    entityType: "resident";
    entityId: string;
    metadata: Record<string, unknown>;
  }): Promise<unknown>;
}

const ACTIVE_REQUEST_STATUSES = new Set([
  "submitted",
  "under_review",
  "in_progress",
  "pending"
]);

const ACTIVE_REFERRAL_STATUSES = new Set([
  "created",
  "sent",
  "accepted",
  "in_progress"
]);

const ACTIVE_CASE_STATUSES = new Set([
  "open",
  "active",
  "in_progress"
]);

function countActive<T>(
  records: T[],
  getStatus: (record: T) => string,
  activeStatuses: Set<string>
): number {
  return records.filter((record) =>
    activeStatuses.has(getStatus(record).toLowerCase())
  ).length;
}

function isOverdue(action: DashboardAction, now: number): boolean {
  if (
    action.status !== "pending" ||
    !action.dueAt
  ) {
    return false;
  }

  const dueTime = Date.parse(action.dueAt);

  return Number.isFinite(dueTime) && dueTime < now;
}

function validateResidentId(residentId: string): void {
  if (
    typeof residentId !== "string" ||
    residentId.trim().length === 0 ||
    residentId.length > 200
  ) {
    throw new Error("A valid resident ID is required.");
  }
}

export class ResidentDashboardService {
  constructor(
    private readonly repository: ResidentDashboardRepository,
    private readonly accessVerifier: DashboardAccessVerifier,
    private readonly audit: DashboardAuditService
  ) {}

  /**
   * Builds a resident's unified service dashboard.
   *
   * Access must be verified before any resident information
   * is retrieved.
   */
  async getDashboard(
    actorId: string,
    residentId: string
  ): Promise<ResidentDashboard> {
    validateResidentId(residentId);
    validateResidentId(actorId);

    const permitted =
      await this.accessVerifier.canViewResidentDashboard(
        actorId,
        residentId
      );

    if (!permitted) {
      throw new Error("Access denied.");
    }

    const resident =
      await this.repository.getResidentProfile(residentId);

    if (!resident) {
      throw new Error("Resident record not found.");
    }

    const [
      requests,
      referrals,
      cases,
      appointments,
      actions
    ] = await Promise.all([
      this.repository.getServiceRequests(residentId),
      this.repository.getReferrals(residentId),
      this.repository.getCases(residentId),
      this.repository.getUpcomingAppointments(residentId),
      this.repository.getPendingActions(residentId)
    ]);

    const now = Date.now();

    const pendingActions = actions.filter(
      (action) => action.status === "pending"
    );

    const dashboard: ResidentDashboard = {
      resident: {
        id: resident.id,
        displayName: resident.displayName,
        status: resident.status
      },

      summary: {
        openServiceRequests: countActive(
          requests,
          (request) => request.status,
          ACTIVE_REQUEST_STATUSES
        ),

        activeReferrals: countActive(
          referrals,
          (referral) => referral.status,
          ACTIVE_REFERRAL_STATUSES
        ),

        activeCases: countActive(
          cases,
          (caseRecord) => caseRecord.status,
          ACTIVE_CASE_STATUSES
        ),

        pendingActions: pendingActions.length,

        overdueActions: pendingActions.filter(
          (action) => isOverdue(action, now)
        ).length,

        upcomingAppointments: appointments.filter(
          (appointment) => {
            const scheduled = Date.parse(
              appointment.scheduledAt
            );

            return (
              Number.isFinite(scheduled) &&
              scheduled >= now
            );
          }
        ).length
      },

      serviceRequests: requests.map((request) => ({
        id: request.id,
        category: request.category,
        status: request.status,
        priority: request.priority,
        createdAt: request.createdAt
      })),

      referrals: referrals.map((referral) => ({
        id: referral.id,
        status: referral.status,
        createdAt: referral.createdAt,
        organizationId: referral.organizationId
      })),

      cases: cases.map((caseRecord) => ({
        id: caseRecord.id,
        status: caseRecord.status,
        priority: caseRecord.priority,
        openedAt: caseRecord.openedAt,
        assignedTo: caseRecord.assignedTo ?? null
      })),

      upcomingAppointments: appointments.filter(
        (appointment) => {
          const scheduled = Date.parse(
            appointment.scheduledAt
          );

          return (
            Number.isFinite(scheduled) &&
            scheduled >= now
          );
        }
      ),

      pendingActions,

      generatedAt: new Date().toISOString()
    };

    await this.audit.record({
      actorId,
      action: "resident.dashboard.viewed",
      entityType: "resident",
      entityId: residentId,
      metadata: {
        requestCount: requests.length,
        referralCount: referrals.length,
        caseCount: cases.length
      }
    });

    return dashboard;
  }
}

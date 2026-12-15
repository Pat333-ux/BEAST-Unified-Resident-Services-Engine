
export type ReportPeriod = "daily" | "weekly" | "monthly" | "quarterly";

export interface ReportingDateRange {
  startDate: string;
  endDate: string;
}

export interface ReportingRequest {
  period: ReportPeriod;
  range: ReportingDateRange;
  organizationId?: string;
}

export interface ServiceRequestMetric {
  total: number;
  open: number;
  completed: number;
  overdue: number;
}

export interface ReferralMetric {
  total: number;
  accepted: number;
  declined: number;
  completed: number;
  pending: number;
}

export interface CaseMetric {
  total: number;
  active: number;
  closed: number;
  overdue: number;
}

export interface OrganizationMetric {
  organizationId: string;
  organizationName: string;
  requestsHandled: number;
  referralsReceived: number;
  referralsCompleted: number;
}

export interface OperationalReport {
  id: string;
  period: ReportPeriod;
  range: ReportingDateRange;
  generatedAt: string;

  serviceRequests: ServiceRequestMetric;
  referrals: ReferralMetric;
  cases: CaseMetric;

  organizations: OrganizationMetric[];

  performance: {
    requestCompletionRate: number;
    referralCompletionRate: number;
    caseClosureRate: number;
  };

  limitations: string[];
}

export interface ReportingDataRepository {
  getServiceRequestMetrics(
    range: ReportingDateRange,
    organizationId?: string
  ): Promise<ServiceRequestMetric>;

  getReferralMetrics(
    range: ReportingDateRange,
    organizationId?: string
  ): Promise<ReferralMetric>;

  getCaseMetrics(
    range: ReportingDateRange,
    organizationId?: string
  ): Promise<CaseMetric>;

  getOrganizationMetrics(
    range: ReportingDateRange,
    organizationId?: string
  ): Promise<OrganizationMetric[]>;
}

export interface ReportingAuthorization {
  canGenerateOperationalReport(
    actorId: string,
    organizationId?: string
  ): Promise<boolean>;
}

export interface ReportingAuditService {
  record(event: {
    actorId: string;
    action: string;
    entityType: "integration";
    entityId: string;
    metadata: Record<string, unknown>;
  }): Promise<unknown>;
}

function validateRange(range: ReportingDateRange): void {
  const start = Date.parse(range.startDate);
  const end = Date.parse(range.endDate);

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start > end
  ) {
    throw new Error("Invalid reporting date range.");
  }

  const maximumRangeDays = 366;
  const rangeDays = (end - start) / 86_400_000;

  if (rangeDays > maximumRangeDays) {
    throw new Error("Reporting range cannot exceed 366 days.");
  }
}

function percentage(
  completed: number,
  total: number
): number {
  if (total <= 0) {
    return 0;
  }

  return Number(((completed / total) * 100).toFixed(2));
}

function validateMetricValues(
  metrics: Record<string, number>
): void {
  for (const [name, value] of Object.entries(metrics)) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`Invalid reporting metric: ${name}.`);
    }
  }
}

export class ReportingService {
  constructor(
    private readonly repository: ReportingDataRepository,
    private readonly authorization: ReportingAuthorization,
    private readonly audit: ReportingAuditService
  ) {}

  async generateReport(
    actorId: string,
    request: ReportingRequest
  ): Promise<OperationalReport> {
    if (!actorId || actorId.trim().length === 0) {
      throw new Error("A valid reporting actor is required.");
    }

    validateRange(request.range);

    if (
      request.organizationId !== undefined &&
      (
        request.organizationId.trim().length === 0 ||
        request.organizationId.length > 200
      )
    ) {
      throw new Error("Invalid organization ID.");
    }

    const permitted =
      await this.authorization.canGenerateOperationalReport(
        actorId,
        request.organizationId
      );

    if (!permitted) {
      throw new Error("Access denied.");
    }

    const [
      serviceRequests,
      referrals,
      cases,
      organizations
    ] = await Promise.all([
      this.repository.getServiceRequestMetrics(
        request.range,
        request.organizationId
      ),
      this.repository.getReferralMetrics(
        request.range,
        request.organizationId
      ),
      this.repository.getCaseMetrics(
        request.range,
        request.organizationId
      ),
      this.repository.getOrganizationMetrics(
        request.range,
        request.organizationId
      )
    ]);

    validateMetricValues(serviceRequests);
    validateMetricValues(referrals);
    validateMetricValues(cases);

    const report: OperationalReport = {
      id: crypto.randomUUID(),
      period: request.period,
      range: request.range,
      generatedAt: new Date().toISOString(),

      serviceRequests,
      referrals,
      cases,

      organizations,

      performance: {
        requestCompletionRate: percentage(
          serviceRequests.completed,
          serviceRequests.total
        ),

        referralCompletionRate: percentage(
          referrals.completed,
          referrals.total
        ),

        caseClosureRate: percentage(
          cases.closed,
          cases.total
        )
      },

      limitations: [
        "Metrics describe recorded BEAST platform activity.",
        "They do not establish government benefit eligibility.",
        "They do not independently verify agency performance outside connected data sources.",
        "Incomplete or delayed source data may affect reporting accuracy."
      ]
    };

    await this.audit.record({
      actorId,
      action: "operational_report.generated",
      entityType: "integration",
      entityId: report.id,
      metadata: {
        period: request.period,
        organizationScoped: Boolean(request.organizationId),
        startDate: request.range.startDate,
        endDate: request.range.endDate
      }
    });

    return report;
  }
}

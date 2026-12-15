
/**
 * BEAST System 3.0
 * Unified Resident Services Engine
 *
 * File: src/domain/models.ts
 * Division: 001–010 Shared Domain Foundation
 *
 * Establishes standardized domain contracts for resident services,
 * household assessments, benefits navigation, referrals,
 * case management, agency coordination, and accountability.
 *
 * IMPORTANT:
 * These models define application workflows only.
 * They do not authorize government eligibility decisions,
 * healthcare determinations, or benefit approvals.
 */

export type EntityId = string;
export type ISODateTime = string;
export type ISODate = string;

// --------------------------------------------------
// 1. ENUMERATIONS AND SHARED TYPES
// --------------------------------------------------

export type ServiceCategory =
  | "benefits"
  | "housing"
  | "healthcare"
  | "workforce"
  | "utilities"
  | "food_assistance"
  | "education"
  | "transportation"
  | "community_support"
  | "other";

export type RecordStatus =
  | "active"
  | "inactive"
  | "archived";

export type CaseStatus =
  | "open"
  | "assigned"
  | "in_progress"
  | "awaiting_resident"
  | "awaiting_agency"
  | "resolved"
  | "closed"
  | "cancelled";

export type ReferralStatus =
  | "draft"
  | "pending"
  | "sent"
  | "accepted"
  | "declined"
  | "in_progress"
  | "completed"
  | "cancelled";

export type PriorityLevel =
  | "low"
  | "normal"
  | "high"
  | "urgent";

export type OrganizationType =
  | "government"
  | "healthcare"
  | "housing"
  | "workforce"
  | "utility"
  | "nonprofit"
  | "community"
  | "other";

export type ConsentStatus =
  | "granted"
  | "denied"
  | "revoked"
  | "pending";

// --------------------------------------------------
// 2. RESIDENT IDENTITY
// --------------------------------------------------

export interface Resident {
  id: EntityId;

  preferredName: string;

  email?: string;

  phone?: string;

  preferredLanguage?: string;

  preferredContactMethod?:
    | "email"
    | "phone"
    | "text"
    | "mail";

  status: RecordStatus;

  createdAt: ISODateTime;

  updatedAt: ISODateTime;
}

// --------------------------------------------------
// 3. HOUSEHOLD MANAGEMENT
// --------------------------------------------------

export interface HouseholdMember {
  residentId: EntityId;

  relationship:
    | "self"
    | "spouse"
    | "child"
    | "parent"
    | "relative"
    | "other";

  isPrimaryContact: boolean;
}

export interface Household {
  id: EntityId;

  primaryResidentId: EntityId;

  members: HouseholdMember[];

  householdSize: number;

  postalCode?: string;

  state?: string;

  status: RecordStatus;

  createdAt: ISODateTime;

  updatedAt: ISODateTime;
}

export interface HouseholdAssessment {
  id: EntityId;

  householdId: EntityId;

  identifiedNeeds: ServiceCategory[];

  priority: PriorityLevel;

  assessmentDate: ISODateTime;

  assessedBy?: EntityId;

  notes?: string;

  createdAt: ISODateTime;
}

// --------------------------------------------------
// 4. ORGANIZATION DIRECTORY
// --------------------------------------------------

export interface ServiceOrganization {
  id: EntityId;

  name: string;

  organizationType: OrganizationType;

  serviceCategories: ServiceCategory[];

  description?: string;

  serviceArea?: string[];

  contactEmail?: string;

  contactPhone?: string;

  website?: string;

  verified: boolean;

  status: RecordStatus;

  createdAt: ISODateTime;

  updatedAt: ISODateTime;
}

// --------------------------------------------------
// 5. RESIDENT SERVICE REQUESTS
// --------------------------------------------------

export interface ServiceRequest {
  id: EntityId;

  residentId: EntityId;

  householdId?: EntityId;

  category: ServiceCategory;

  title: string;

  description?: string;

  priority: PriorityLevel;

  status: CaseStatus;

  assignedOrganizationId?: EntityId;

  assignedWorkerId?: EntityId;

  requestedAt: ISODateTime;

  dueDate?: ISODate;

  resolvedAt?: ISODateTime;

  createdAt: ISODateTime;

  updatedAt: ISODateTime;
}

// --------------------------------------------------
// 6. REFERRAL MANAGEMENT
// --------------------------------------------------

export interface ServiceReferral {
  id: EntityId;

  serviceRequestId: EntityId;

  residentId: EntityId;

  receivingOrganizationId: EntityId;

  category: ServiceCategory;

  status: ReferralStatus;

  sentAt?: ISODateTime;

  acceptedAt?: ISODateTime;

  completedAt?: ISODateTime;

  followUpDate?: ISODate;

  createdAt: ISODateTime;

  updatedAt: ISODateTime;
}

// --------------------------------------------------
// 7. CASE MANAGEMENT
// --------------------------------------------------

export interface CaseRecord {
  id: EntityId;

  residentId: EntityId;

  householdId?: EntityId;

  serviceRequestIds: EntityId[];

  assignedWorkerId?: EntityId;

  assignedOrganizationId?: EntityId;

  status: CaseStatus;

  priority: PriorityLevel;

  openedAt: ISODateTime;

  lastActivityAt: ISODateTime;

  closedAt?: ISODateTime;

  createdAt: ISODateTime;

  updatedAt: ISODateTime;
}

export interface CaseActivity {
  id: EntityId;

  caseId: EntityId;

  actorId: EntityId;

  activityType:
    | "created"
    | "assigned"
    | "updated"
    | "note_added"
    | "referral_created"
    | "status_changed"
    | "follow_up"
    | "resolved"
    | "closed";

  description: string;

  occurredAt: ISODateTime;
}

// --------------------------------------------------
// 8. CONSENT AND AUTHORIZATION
// --------------------------------------------------

export interface ResidentConsent {
  id: EntityId;

  residentId: EntityId;

  grantedToOrganizationId: EntityId;

  permittedCategories: ServiceCategory[];

  status: ConsentStatus;

  purpose: string;

  grantedAt?: ISODateTime;

  expiresAt?: ISODateTime;

  revokedAt?: ISODateTime;

  recordedAt: ISODateTime;
}

// --------------------------------------------------
// 9. ACCOUNTABILITY AND AUDIT EVENTS
// --------------------------------------------------

export interface AuditEvent {
  id: EntityId;

  actorId: EntityId;

  organizationId?: EntityId;

  entityType:
    | "resident"
    | "household"
    | "service_request"
    | "referral"
    | "case"
    | "consent";

  entityId: EntityId;

  action: string;

  occurredAt: ISODateTime;

  correlationId: string;

  outcome:
    | "success"
    | "failure"
    | "denied";

  metadata?: Record<string, string | number | boolean>;
}

// --------------------------------------------------
// 10. PAGINATION AND API RESPONSE CONTRACTS
// --------------------------------------------------

export interface PaginationOptions {
  page: number;

  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];

  page: number;

  pageSize: number;

  totalItems: number;

  totalPages: number;
}

export interface ApiError {
  code: string;

  message: string;

  correlationId?: string;
}

export interface ApiResponse<T> {
  success: boolean;

  data?: T;

  error?: ApiError;

  timestamp: ISODateTime;
}

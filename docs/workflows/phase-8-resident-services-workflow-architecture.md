
# Phase 8 — Resident Services Workflow Architecture

**System:** BEAST Unified Resident Services Engine  
**Phase:** 8 — End-to-End Resident Services Workflow Integration  
**Version:** 1.0  
**Status:** Architecture Specification — Pending Implementation and Review

---

## 1. Purpose

Phase 8 establishes the application workflow architecture connecting residents, households, benefits, agencies, services, referrals, cases, documents, notifications, and audit events.

The objective is to provide a coordinated resident-services experience through one consistent workflow rather than requiring residents to navigate disconnected service processes.

BEAST is intended to support public-benefit navigation and coordinated community services. It does not replace agency eligibility determinations or official government systems.

## 2. Core Workflow

The intended resident journey is:

1. Resident begins an intake.
2. System validates submitted information.
3. Resident identity and household relationships are established.
4. Resident identifies needs and requested assistance.
5. System identifies potentially relevant programs and services.
6. Resident reviews information and authorizes appropriate referrals.
7. Applications and referrals are tracked.
8. Authorized agencies or service providers receive appropriate requests.
9. Case activities and status changes are recorded.
10. Resident receives understandable status updates.
11. The workflow closes or remains open for continued assistance.

## 3. Workflow Domains

### 3.1 Resident Intake

Responsibilities:

- Capture resident-submitted information.
- Validate required fields.
- Record consent and authorization.
- Prevent duplicate submissions where appropriate.
- Generate a workflow correlation identifier.

### 3.2 Household Coordination

Responsibilities:

- Associate residents with households.
- Track household membership.
- Identify primary household contacts.
- Preserve membership history.
- Enforce access restrictions.

### 3.3 Needs Assessment

Responsibilities:

- Capture requested assistance.
- Identify urgent service needs.
- Record resident priorities.
- Distinguish confirmed information from resident-reported information.
- Avoid making unsupported eligibility decisions.

### 3.4 Benefit Navigation

Responsibilities:

- Identify potentially relevant benefits.
- Explain general program requirements.
- Track application milestones.
- Record resident decisions.
- Direct official determinations to the responsible agency.

### 3.5 Agency and Service Coordination

Responsibilities:

- Maintain agency and service directories.
- Match referrals to appropriate services.
- Record referral authorization.
- Track referral acceptance and completion.
- Preserve communication history.

### 3.6 Case Coordination

Responsibilities:

- Maintain an understandable case timeline.
- Assign authorized personnel.
- Record tasks and milestones.
- Track unresolved needs.
- Escalate overdue workflow activities.

### 3.7 Notifications

Responsibilities:

- Provide clear resident updates.
- Track delivery attempts.
- Support notification preferences.
- Avoid exposing sensitive information in messages.
- Record notification outcomes.

## 4. Workflow State Model

The overall workflow uses the following conceptual states:

| State | Meaning |
|---|---|
| DRAFT | Intake started but not submitted |
| SUBMITTED | Resident submitted information |
| VALIDATING | Information is being checked |
| NEEDS_REVIEW | Human review is required |
| READY_FOR_COORDINATION | Required checks are complete |
| IN_PROGRESS | Services or applications are underway |
| WAITING_ON_RESIDENT | Resident action is required |
| WAITING_ON_AGENCY | Agency or provider response is pending |
| RESOLVED | Current requested needs have been addressed |
| CLOSED | Workflow formally closed |
| REOPENED | Previously closed workflow requires additional work |

State transitions must be explicit, validated, and recorded.

## 5. Workflow Integrity Rules

- Every workflow must have a unique identifier.
- State transitions must be authorized.
- Important transitions must generate audit events.
- Duplicate submissions must be handled idempotently.
- Failed operations must not leave partially updated records.
- Resident-facing status descriptions must be understandable.
- Personal information must be limited to authorized purposes.
- Human review must remain available for consequential decisions.

## 6. Human Review and Resident Control

BEAST must not treat automated recommendations as final eligibility decisions.

Residents must be able to:

- Review information submitted on their behalf.
- Correct inaccurate information.
- Understand what information is being shared.
- Authorize or decline referrals where applicable.
- Request human assistance.
- Receive explanations of outstanding actions.

## 7. Integration Boundaries

The workflow architecture may connect with:

- Resident intake services.
- Household repositories.
- Benefit repositories.
- Agency directories.
- Service directories.
- Referral management.
- Case management.
- Document metadata.
- Notification services.
- Audit infrastructure.

External integrations must use documented contracts, authentication, authorization, data minimization, and error handling.

No external government integration should be represented as operational until its authorization, technical connection, and successful operation have been verified.

## 8. Reliability Requirements

Each workflow operation should consider:

- Transaction boundaries.
- Idempotency.
- Retry limits.
- Timeout behavior.
- Partial failure recovery.
- Correlation identifiers.
- Audit recording.
- Monitoring and alerting.

A failed notification must not silently undo an otherwise successful resident application submission.

## 9. Phase 8 File Sequence

The planned implementation sequence is:

1. Resident-services workflow architecture.
2. Workflow domain types.
3. Workflow state machine.
4. Workflow validation schemas.
5. Workflow persistence contract.
6. Workflow repository implementation.
7. Workflow service.
8. Resident intake integration.
9. Household coordination integration.
10. Benefit navigation integration.
11. Agency and referral integration.
12. Case coordination integration.
13. Notification and audit integration.
14. End-to-end workflow tests and operational documentation.

## 10. Completion Criteria

Phase 8 will be considered technically complete only when:

- Workflow state transitions are implemented and validated.
- Repository operations are tested against the actual schema.
- Resident and household workflows are integrated.
- Benefit and referral coordination are connected.
- Audit events are generated for required operations.
- Notification behavior is tested.
- Failure and retry scenarios are covered.
- End-to-end tests pass in a controlled environment.
- Security and privacy boundaries are reviewed.

**Engineering principle:** Every resident should be able to understand where their request stands, what happens next, and whether they need to take action.

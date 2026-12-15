
/**
 * BEAST System 3.0
 * Unified Resident Services Engine
 *
 * File: src/services/household.service.ts
 * Division: 002 - Household Assessment
 *
 * Household lifecycle and assessment management.
 */

import { randomUUID } from "node:crypto";

import type {
  Household,
  HouseholdAssessment,
  AuditEvent,
  ISODateTime,
} from "../domain/models";

import {
  createHouseholdSchema,
  updateHouseholdSchema,
  householdAssessmentSchema,
} from "../validation/household.schema";

import type {
  CreateHouseholdInput,
  UpdateHouseholdInput,
  HouseholdAssessmentInput,
} from "../validation/household.schema";

// --------------------------------------------------
// 1. SERVICE ERRORS
// --------------------------------------------------

export class HouseholdServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "HouseholdServiceError";
  }
}

// --------------------------------------------------
// 2. REPOSITORY CONTRACTS
// --------------------------------------------------

export interface HouseholdRepository {
  create(household: Household): Promise<Household>;

  findById(id: string): Promise<Household | null>;

  update(
    id: string,
    changes: Partial<Household>
  ): Promise<Household>;

  saveAssessment(
    assessment: HouseholdAssessment
  ): Promise<HouseholdAssessment>;
}

export interface HouseholdResidentVerifier {
  existsAndIsActive(
    residentId: string
  ): Promise<boolean>;
}

export interface HouseholdAuditService {
  record(event: AuditEvent): Promise<void>;
}

// --------------------------------------------------
// 3. HOUSEHOLD SERVICE
// --------------------------------------------------

export class HouseholdService {
  constructor(
    private readonly repository: HouseholdRepository,
    private readonly residents: HouseholdResidentVerifier,
    private readonly audit: HouseholdAuditService
  ) {}

  private now(): ISODateTime {
    return new Date().toISOString();
  }

  private auditEvent(
    actorId: string,
    householdId: string,
    action: string
  ): AuditEvent {
    return {
      id: randomUUID(),
      actorId,
      entityType: "household",
      entityId: householdId,
      action,
      occurredAt: this.now(),
      correlationId: randomUUID(),
      outcome: "success",
    };
  }

  // ----------------------------------------------
  // 4. CREATE HOUSEHOLD
  // ----------------------------------------------

  async createHousehold(
    input: CreateHouseholdInput,
    actorId: string
  ): Promise<Household> {
    const validation =
      createHouseholdSchema.safeParse(input);

    if (!validation.success) {
      throw new HouseholdServiceError(
        "INVALID_HOUSEHOLD_INPUT",
        validation.error.message
      );
    }

    const data = validation.data;

    // Verify every member exists and is active.
    for (const member of data.members) {
      const valid =
        await this.residents.existsAndIsActive(
          member.residentId
        );

      if (!valid) {
        throw new HouseholdServiceError(
          "INVALID_HOUSEHOLD_MEMBER",
          `Resident ${member.residentId} does not exist or is inactive`
        );
      }
    }

    const timestamp = this.now();

    const household: Household = {
      id: randomUUID(),
      primaryResidentId: data.primaryResidentId,
      members: data.members,
      householdSize: data.members.length,
      postalCode: data.postalCode,
      state: data.state,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const created =
      await this.repository.create(household);

    await this.audit.record(
      this.auditEvent(
        actorId,
        created.id,
        "household.created"
      )
    );

    return created;
  }

  // ----------------------------------------------
  // 5. RETRIEVE HOUSEHOLD
  // ----------------------------------------------

  async getHousehold(
    householdId: string,
    actorId: string
  ): Promise<Household> {
    const household =
      await this.repository.findById(householdId);

    if (!household) {
      throw new HouseholdServiceError(
        "HOUSEHOLD_NOT_FOUND",
        "Household record was not found"
      );
    }

    await this.audit.record(
      this.auditEvent(
        actorId,
        householdId,
        "household.read"
      )
    );

    return household;
  }

  // ----------------------------------------------
  // 6. UPDATE HOUSEHOLD
  // ----------------------------------------------

  async updateHousehold(
    householdId: string,
    input: UpdateHouseholdInput,
    actorId: string
  ): Promise<Household> {
    const validation =
      updateHouseholdSchema.safeParse(input);

    if (!validation.success) {
      throw new HouseholdServiceError(
        "INVALID_HOUSEHOLD_UPDATE",
        validation.error.message
      );
    }

    const existing =
      await this.repository.findById(householdId);

    if (!existing) {
      throw new HouseholdServiceError(
        "HOUSEHOLD_NOT_FOUND",
        "Household record was not found"
      );
    }

    if (existing.status !== "active") {
      throw new HouseholdServiceError(
        "HOUSEHOLD_NOT_ACTIVE",
        "Inactive households cannot be updated"
      );
    }

    const updatedMembers =
      validation.data.members ?? existing.members;

    const updatedPrimary =
      validation.data.primaryResidentId ??
      existing.primaryResidentId;

    const memberIds = updatedMembers.map(
      (member) => member.residentId
    );

    if (
      new Set(memberIds).size !== memberIds.length
    ) {
      throw new HouseholdServiceError(
        "DUPLICATE_HOUSEHOLD_MEMBER",
        "Duplicate household members are not permitted"
      );
    }

    if (!memberIds.includes(updatedPrimary)) {
      throw new HouseholdServiceError(
        "PRIMARY_RESIDENT_MISSING",
        "Primary resident must be a household member"
      );
    }

    for (const member of updatedMembers) {
      const valid =
        await this.residents.existsAndIsActive(
          member.residentId
        );

      if (!valid) {
        throw new HouseholdServiceError(
          "INVALID_HOUSEHOLD_MEMBER",
          "Household contains an invalid or inactive resident"
        );
      }
    }

    const updated = await this.repository.update(
      householdId,
      {
        ...validation.data,
        householdSize: updatedMembers.length,
        members: updatedMembers,
        primaryResidentId: updatedPrimary,
        updatedAt: this.now(),
      }
    );

    await this.audit.record(
      this.auditEvent(
        actorId,
        householdId,
        "household.updated"
      )
    );

    return updated;
  }

  // ----------------------------------------------
  // 7. CREATE HOUSEHOLD ASSESSMENT
  // ----------------------------------------------

  async createAssessment(
    input: HouseholdAssessmentInput,
    actorId: string
  ): Promise<HouseholdAssessment> {
    const validation =
      householdAssessmentSchema.safeParse(input);

    if (!validation.success) {
      throw new HouseholdServiceError(
        "INVALID_ASSESSMENT_INPUT",
        validation.error.message
      );
    }

    const household =
      await this.repository.findById(
        validation.data.householdId
      );

    if (!household || household.status !== "active") {
      throw new HouseholdServiceError(
        "HOUSEHOLD_NOT_AVAILABLE",
        "An active household is required for assessment"
      );
    }

    const assessment: HouseholdAssessment = {
      id: randomUUID(),
      householdId: household.id,
      identifiedNeeds:
        validation.data.identifiedNeeds,
      priority: validation.data.priority,
      assessedBy: validation.data.assessedBy,
      notes: validation.data.notes,
      assessmentDate: this.now(),
      createdAt: this.now(),
    };

    const created =
      await this.repository.saveAssessment(
        assessment
      );

    await this.audit.record({
      id: randomUUID(),
      actorId,
      entityType: "household",
      entityId: household.id,
      action: "assessment.created",
      occurredAt: this.now(),
      correlationId: randomUUID(),
      outcome: "success",
    });

    return created;
  }
}

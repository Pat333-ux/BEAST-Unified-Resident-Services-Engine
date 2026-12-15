
/**
 * BEAST System 3.0
 * Unified Resident Services Engine
 *
 * File: src/services/resident.service.ts
 * Division: 001 - Resident Identity
 *
 * Resident lifecycle management.
 *
 * Uses an injectable repository so database
 * implementations can be connected independently.
 */

import { randomUUID } from "node:crypto";

import type {
  Resident,
  AuditEvent,
  ISODateTime,
} from "../domain/models";

import {
  createResidentSchema,
  updateResidentSchema,
} from "../validation/resident.schema";

import type {
  CreateResidentInput,
  UpdateResidentInput,
} from "../validation/resident.schema";

// --------------------------------------------------
// 1. SERVICE ERRORS
// --------------------------------------------------

export class ResidentServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "ResidentServiceError";
  }
}

// --------------------------------------------------
// 2. REPOSITORY CONTRACT
// --------------------------------------------------

export interface ResidentRepository {
  create(resident: Resident): Promise<Resident>;

  findById(id: string): Promise<Resident | null>;

  update(
    id: string,
    changes: Partial<Resident>
  ): Promise<Resident>;

  archive(id: string): Promise<void>;
}

// --------------------------------------------------
// 3. AUDIT CONTRACT
// --------------------------------------------------

export interface ResidentAuditService {
  record(event: AuditEvent): Promise<void>;
}

// --------------------------------------------------
// 4. RESIDENT SERVICE
// --------------------------------------------------

export class ResidentService {
  constructor(
    private readonly repository: ResidentRepository,
    private readonly audit: ResidentAuditService
  ) {}

  private now(): ISODateTime {
    return new Date().toISOString();
  }

  private createAuditEvent(
    actorId: string,
    residentId: string,
    action: string,
    outcome: "success" | "failure" | "denied"
  ): AuditEvent {
    return {
      id: randomUUID(),
      actorId,
      entityType: "resident",
      entityId: residentId,
      action,
      occurredAt: this.now(),
      correlationId: randomUUID(),
      outcome,
    };
  }

  // ----------------------------------------------
  // 5. CREATE RESIDENT
  // ----------------------------------------------

  async createResident(
    input: CreateResidentInput,
    actorId: string
  ): Promise<Resident> {
    const validation =
      createResidentSchema.safeParse(input);

    if (!validation.success) {
      throw new ResidentServiceError(
        "INVALID_RESIDENT_INPUT",
        validation.error.message
      );
    }

    const timestamp = this.now();

    const resident: Resident = {
      id: randomUUID(),
      preferredName: validation.data.preferredName,
      email: validation.data.email,
      phone: validation.data.phone,
      preferredLanguage:
        validation.data.preferredLanguage,
      preferredContactMethod:
        validation.data.preferredContactMethod,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const created =
      await this.repository.create(resident);

    await this.audit.record(
      this.createAuditEvent(
        actorId,
        created.id,
        "resident.created",
        "success"
      )
    );

    return created;
  }

  // ----------------------------------------------
  // 6. RETRIEVE RESIDENT
  // ----------------------------------------------

  async getResident(
    residentId: string,
    actorId: string
  ): Promise<Resident> {
    const resident =
      await this.repository.findById(residentId);

    if (!resident) {
      throw new ResidentServiceError(
        "RESIDENT_NOT_FOUND",
        "Resident record was not found"
      );
    }

    await this.audit.record(
      this.createAuditEvent(
        actorId,
        residentId,
        "resident.read",
        "success"
      )
    );

    return resident;
  }

  // ----------------------------------------------
  // 7. UPDATE RESIDENT
  // ----------------------------------------------

  async updateResident(
    residentId: string,
    input: UpdateResidentInput,
    actorId: string
  ): Promise<Resident> {
    const validation =
      updateResidentSchema.safeParse(input);

    if (!validation.success) {
      throw new ResidentServiceError(
        "INVALID_RESIDENT_UPDATE",
        validation.error.message
      );
    }

    const existing =
      await this.repository.findById(residentId);

    if (!existing) {
      throw new ResidentServiceError(
        "RESIDENT_NOT_FOUND",
        "Resident record was not found"
      );
    }

    if (existing.status !== "active") {
      throw new ResidentServiceError(
        "RESIDENT_NOT_ACTIVE",
        "Inactive resident records cannot be updated"
      );
    }

    const updated = await this.repository.update(
      residentId,
      {
        ...validation.data,
        updatedAt: this.now(),
      }
    );

    await this.audit.record(
      this.createAuditEvent(
        actorId,
        residentId,
        "resident.updated",
        "success"
      )
    );

    return updated;
  }

  // ----------------------------------------------
  // 8. ARCHIVE RESIDENT
  // ----------------------------------------------

  async archiveResident(
    residentId: string,
    actorId: string
  ): Promise<void> {
    const existing =
      await this.repository.findById(residentId);

    if (!existing) {
      throw new ResidentServiceError(
        "RESIDENT_NOT_FOUND",
        "Resident record was not found"
      );
    }

    if (existing.status === "archived") {
      throw new ResidentServiceError(
        "RESIDENT_ALREADY_ARCHIVED",
        "Resident record is already archived"
      );
    }

    await this.repository.archive(residentId);

    await this.audit.record(
      this.createAuditEvent(
        actorId,
        residentId,
        "resident.archived",
        "success"
      )
    );
  }
}

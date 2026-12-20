
import { describe, expect, it } from "vitest";

import {
  DeadlineSchema,
  TaskSchema,
  AppointmentSchema,
  ProgramSchema,
  HouseholdNeedSchema,
  ConsentRecordSchema,
  AgencyUserSchema,
  ResidentMessageSchema,
} from "./index.js";

describe("BEAST 3.0 validation schemas", () => {
  describe("DeadlineSchema", () => {
    const validDeadline = {
      id: "deadline-001",
      residentId: "resident-001",
      type: "DOCUMENT_SUBMISSION",
      title: "Submit required documents",
      dueAt: new Date("2027-01-15T17:00:00Z"),
      status: "OPEN",
      priority: "HIGH",
      reminderEnabled: true,
      reminderLeadDays: 3,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("accepts a valid deadline", () => {
      expect(DeadlineSchema.safeParse(validDeadline).success).toBe(true);
    });

    it("rejects a completed deadline without a completion date", () => {
      const result = DeadlineSchema.safeParse({
        ...validDeadline,
        status: "COMPLETED",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("TaskSchema", () => {
    const validTask = {
      id: "task-001",
      title: "Contact resident",
      type: "RESIDENT_FOLLOW_UP",
      status: "OPEN",
      priority: "NORMAL",
      requiresResidentContact: true,
      requiresSupervisorReview: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("accepts a valid task", () => {
      expect(TaskSchema.safeParse(validTask).success).toBe(true);
    });

    it("rejects a task without a title", () => {
      const result = TaskSchema.safeParse({
        ...validTask,
        title: "",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("AppointmentSchema", () => {
    const validAppointment = {
      id: "appointment-001",
      residentId: "resident-001",
      type: "CASE_REVIEW",
      status: "SCHEDULED",
      mode: "IN_PERSON",
      title: "Resident support meeting",
      startsAt: new Date("2027-01-10T14:00:00Z"),
      endsAt: new Date("2027-01-10T15:00:00Z"),
      confirmationRequired: true,
      reminderEnabled: true,
      reminderLeadHours: 24,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("accepts a valid appointment", () => {
      expect(AppointmentSchema.safeParse(validAppointment).success).toBe(true);
    });

    it("rejects an appointment ending before it starts", () => {
      const result = AppointmentSchema.safeParse({
        ...validAppointment,
        endsAt: new Date("2027-01-10T13:00:00Z"),
      });

      expect(result.success).toBe(false);
    });
  });

  describe("ProgramSchema", () => {
    const validProgram = {
      id: "program-001",
      name: "Family Stability Support",
      slug: "family-stability-support",
      description: "Coordinated support for household stability.",
      category: "FAMILY_SUPPORT",
      status: "ACTIVE",
      eligibilityType: "AGENCY_REVIEW",
      partnerAgencyIds: [],
      serviceIds: [],
      supportedRegions: ["Indiana"],
      applicationRequired: false,
      referralRequired: false,
      documentationRequired: false,
      householdBased: true,
      familyPreservationFocused: true,
      enrollmentCount: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("accepts a valid program", () => {
      expect(ProgramSchema.safeParse(validProgram).success).toBe(true);
    });

    it("rejects a program with an empty name", () => {
      const result = ProgramSchema.safeParse({
        ...validProgram,
        name: "",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("HouseholdNeedSchema", () => {
    const validNeed = {
      id: "need-001",
      householdId: "household-001",
      category: "HOUSING",
      title: "Housing stability assistance",
      priority: "HIGH",
      status: "IDENTIFIED",
      relatedProgramIds: [],
      relatedReferralIds: [],
      assessmentRequired: true,
      residentConsentRecorded: false,
      followUpRequired: false,
      identifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("accepts a valid household need", () => {
      expect(HouseholdNeedSchema.safeParse(validNeed).success).toBe(true);
    });
  });

  describe("ConsentRecordSchema", () => {
    const validConsent = {
      id: "consent-001",
      residentId: "resident-001",
      purpose: "Coordinated service referral",
      status: "PENDING",
      method: "DIGITAL",
      informationCategories: ["CONTACT_INFORMATION"],
      authorizedAgencyIds: [],
      authorizedUserIds: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("accepts a valid pending consent record", () => {
      expect(ConsentRecordSchema.safeParse(validConsent).success).toBe(true);
    });

    it("rejects a consent record without a purpose", () => {
      const result = ConsentRecordSchema.safeParse({
        ...validConsent,
        purpose: "",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("AgencyUserSchema", () => {
    const validAgencyUser = {
      id: "agency-user-001",
      agencyId: "agency-001",
      userId: "user-001",
      role: "CASE_WORKER",
      status: "INVITED",
      workEmail: "worker@example.org",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("accepts a valid agency user", () => {
      expect(AgencyUserSchema.safeParse(validAgencyUser).success).toBe(true);
    });
  });

  describe("ResidentMessageSchema", () => {
    const validMessage = {
      id: "message-001",
      residentId: "resident-001",
      type: "CASE_UPDATE",
      status: "DRAFT",
      channel: "EMAIL",
      subject: "Your support request",
      body: "Your request is being reviewed.",
      requiresResponse: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it("accepts a valid resident message", () => {
      expect(ResidentMessageSchema.safeParse(validMessage).success).toBe(true);
    });

    it("rejects a message with an empty body", () => {
      const result = ResidentMessageSchema.safeParse({
        ...validMessage,
        body: "",
      });

      expect(result.success).toBe(false);
    });
  });
});

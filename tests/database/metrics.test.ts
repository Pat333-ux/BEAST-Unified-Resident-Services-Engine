
import { describe, expect, it } from "vitest";

import {
  DEFAULT_DATABASE_METRICS_POLICY,
  getDatabaseMetricsPolicy,
  shouldCollectDatabaseMetric,
  validateDatabaseMetricOperation,
  validateDatabaseMetricsPolicy,
} from "../../src/database/database.metrics-policy";

describe("Database metrics policy", () => {
  describe("default policy", () => {
    it("should expose a default metrics policy", () => {
      expect(DEFAULT_DATABASE_METRICS_POLICY).toBeDefined();
      expect(typeof DEFAULT_DATABASE_METRICS_POLICY).toBe("object");
    });

    it("should return a usable policy through the policy accessor", () => {
      const policy = getDatabaseMetricsPolicy();

      expect(policy).toBeDefined();
      expect(typeof policy).toBe("object");
    });
  });

  describe("policy validation", () => {
    it("should accept the default policy", () => {
      const result = validateDatabaseMetricsPolicy(
        DEFAULT_DATABASE_METRICS_POLICY,
      );

      expect(result).toBeTruthy();
    });

    it("should reject a null policy", () => {
      expect(() =>
        validateDatabaseMetricsPolicy(null as never),
      ).toThrow();
    });

    it("should reject an undefined policy", () => {
      expect(() =>
        validateDatabaseMetricsPolicy(undefined as never),
      ).toThrow();
    });
  });

  describe("operation validation", () => {
    it("should accept a non-empty operation name", () => {
      expect(
        validateDatabaseMetricOperation("resident.findMany"),
      ).toBeTruthy();
    });

    it("should reject an empty operation name", () => {
      expect(() =>
        validateDatabaseMetricOperation(""),
      ).toThrow();
    });

    it("should reject a whitespace-only operation name", () => {
      expect(() =>
        validateDatabaseMetricOperation("   "),
      ).toThrow();
    });
  });

  describe("metric collection filtering", () => {
    it("should return a boolean collection decision", () => {
      const decision = shouldCollectDatabaseMetric(
        "resident.findMany",
      );

      expect(typeof decision).toBe("boolean");
    });

    it("should not collect metrics for an empty operation name", () => {
      expect(() =>
        shouldCollectDatabaseMetric(""),
      ).toThrow();
    });
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { academicPlacementReportSchema } from "./academic-placement-schema";

const validReport = {
  reportingYear: 2026,
  department: "Computer Science",
  cohortSize: 120,
  placedCount: 84,
  averagePackageLpa: 12.5,
  highestPackageLpa: 28,
};

test("accepts a valid aggregate placement report", () => {
  const result = academicPlacementReportSchema.parse(validReport);
  assert.equal(result.placedCount, 84);
});

test("rejects impossible cohort and package values", () => {
  assert.equal(
    academicPlacementReportSchema.safeParse({
      ...validReport,
      placedCount: 121,
    }).success,
    false,
  );
  assert.equal(
    academicPlacementReportSchema.safeParse({
      ...validReport,
      averagePackageLpa: 30,
      highestPackageLpa: 28,
    }).success,
    false,
  );
});

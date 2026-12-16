import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateDemandWeightedCoverage,
  isSkillDemandStale,
} from "./academic-metrics";

test("calculates weighted coverage from case-insensitive exact skill matches", () => {
  const coverage = calculateDemandWeightedCoverage(
    [" JavaScript ", "SQL"],
    [
      { skill: "javascript", demandWeight: 50 },
      { skill: "SQL", demandWeight: 30 },
      { skill: "AWS", demandWeight: 20 },
    ],
  );
  assert.equal(coverage, 80);
});

test("returns zero when no demand skills match and null when there is no dataset", () => {
  assert.equal(
    calculateDemandWeightedCoverage(["Go"], [
      { skill: "Python", demandWeight: 10 },
    ]),
    0,
  );
  assert.equal(calculateDemandWeightedCoverage(["Go"], []), null);
});

test("marks a snapshot stale only when its end date is more than 12 months old", () => {
  const now = new Date("2026-12-14T20:00:00.000Z");
  assert.equal(
    isSkillDemandStale(new Date("2025-12-14T00:00:00.000Z"), now),
    false,
  );
  assert.equal(
    isSkillDemandStale(new Date("2025-12-13T00:00:00.000Z"), now),
    true,
  );
});

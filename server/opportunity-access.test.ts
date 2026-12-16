import assert from "node:assert/strict";
import { test } from "node:test";
import { canViewOpportunityKind } from "./opportunity-access";

test("Academicians can view faculty listings and internships but not candidate roles", () => {
  assert.equal(canViewOpportunityKind("ACADEMICIAN", "FDP"), true);
  assert.equal(canViewOpportunityKind("ACADEMICIAN", "RESEARCH"), true);
  assert.equal(canViewOpportunityKind("ACADEMICIAN", "INTERNSHIP"), true);
  assert.equal(canViewOpportunityKind("ACADEMICIAN", "FULL_TIME"), false);
});

test("Candidates cannot view or apply to faculty-only listing types", () => {
  assert.equal(canViewOpportunityKind("CANDIDATE", "INTERNSHIP"), true);
  assert.equal(canViewOpportunityKind("CANDIDATE", "FDP"), false);
  assert.equal(canViewOpportunityKind("CANDIDATE", "CONSULTANCY"), false);
});

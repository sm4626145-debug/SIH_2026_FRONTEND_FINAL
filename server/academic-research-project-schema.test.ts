import assert from "node:assert/strict";
import { test } from "node:test";
import { academicResearchProjectSchema } from "./academic-research-project-schema";

const validProject = {
  title: "Industry-aligned curriculum research",
  funder: "Research Council",
  fundingAmount: 245000,
  status: "ACTIVE",
  progress: 50,
  startsAt: "2025-01-01",
  endsAt: "2027-01-01",
  teamSize: 4,
};

test("accepts valid project details and optional funding fields", () => {
  const result = academicResearchProjectSchema.parse({
    ...validProject,
    funder: null,
    fundingAmount: null,
    teamSize: null,
  });
  assert.equal(result.fundingAmount, null);
  assert.equal(result.teamSize, null);
});

test("rejects invalid progress, negative funding, and reversed dates", () => {
  const result = academicResearchProjectSchema.safeParse({
    ...validProject,
    progress: 101,
    fundingAmount: -1,
    startsAt: "2027-01-01",
    endsAt: "2025-01-01",
  });
  assert.equal(result.success, false);
});

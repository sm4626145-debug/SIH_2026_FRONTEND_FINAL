import assert from "node:assert/strict";
import { test } from "node:test";
import { opportunitySchema } from "./opportunity-schema";

const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);

test("accepts FDP and research listings with optional seats and future deadline", () => {
  for (const kind of ["FDP", "FACULTY_INTERNSHIP", "CONSULTANCY", "RESEARCH"]) {
    const result = opportunitySchema.safeParse({
      title: "Faculty research and development opportunity",
      kind,
      description: "A detailed description of the faculty opportunity.",
      deadline: futureDate,
      seats: 12,
      skills: ["Research"],
    });
    assert.equal(result.success, true);
  }
});

test("rejects past deadlines and non-positive seat counts", () => {
  const result = opportunitySchema.safeParse({
    title: "Faculty research and development opportunity",
    kind: "RESEARCH",
    description: "A detailed description of the faculty opportunity.",
    deadline: "2000-01-01",
    seats: 0,
    skills: ["Research"],
  });
  assert.equal(result.success, false);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { academicPublicationSchema } from "./academic-publication-schema";

test("trims and validates academic publication details", () => {
  const result = academicPublicationSchema.parse({
    title: "  Research on Skill Alignment  ",
    venue: "  Education Journal  ",
    year: 2026,
    citations: 12,
    status: "PUBLISHED",
  });

  assert.equal(result.title, "Research on Skill Alignment");
  assert.equal(result.venue, "Education Journal");
});

test("rejects invalid publication years, negative citations, and unknown statuses", () => {
  const result = academicPublicationSchema.safeParse({
    title: "Research on Skill Alignment",
    venue: "Education Journal",
    year: 2200,
    citations: -1,
    status: "DRAFT",
  });

  assert.equal(result.success, false);
});

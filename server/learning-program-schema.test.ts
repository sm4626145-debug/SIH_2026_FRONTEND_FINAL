import assert from "node:assert/strict";
import { test } from "node:test";
import { learningProgramSchema } from "./learning-program-schema";

const validProgram = {
  title: "Azure Cloud Fundamentals Bootcamp",
  type: "CERTIFICATION",
  description: "An eight-week program covering Azure cloud fundamentals.",
  duration: "8 weeks",
  seats: 60,
  skills: ["Azure", "Cloud Computing"],
};

test("accepts valid learning program details", () => {
  const result = learningProgramSchema.parse(validProgram);
  assert.equal(result.title, "Azure Cloud Fundamentals Bootcamp");
  assert.equal(result.seats, 60);
});

test("rejects invalid seat capacity and duplicate skills", () => {
  const result = learningProgramSchema.safeParse({
    ...validProgram,
    seats: 0,
    skills: ["Azure", " azure "],
  });
  assert.equal(result.success, false);
});

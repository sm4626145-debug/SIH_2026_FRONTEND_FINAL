import assert from "node:assert/strict";
import { test } from "node:test";
import { academicRecognitionSchema } from "./academic-recognition-schema";

const validAward = {
  type: "AWARD",
  title: "Outstanding Educator",
  organization: "Education Council",
  year: 2025,
  referenceNumber: null,
  status: null,
};

test("accepts award, membership, and patent recognition records", () => {
  assert.equal(academicRecognitionSchema.safeParse(validAward).success, true);
  assert.equal(academicRecognitionSchema.safeParse({
    ...validAward,
    type: "MEMBERSHIP",
    title: "Senior Member",
    organization: "IEEE",
  }).success, true);
  assert.equal(academicRecognitionSchema.safeParse({
    ...validAward,
    type: "PATENT",
    title: "Adaptive Assessment Framework",
    organization: null,
    referenceNumber: "PAT-123",
    status: "Under examination",
  }).success, true);
});

test("requires an organization for awards and memberships", () => {
  const result = academicRecognitionSchema.safeParse({
    ...validAward,
    organization: null,
  });
  assert.equal(result.success, false);
});

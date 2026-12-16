import assert from "node:assert/strict";
import { test } from "node:test";
import {
  researchInterestDecisionSchema,
  researchInterestSchema,
} from "./research-interest-schema";

test("validates an Academician's interest message", () => {
  assert.equal(
    researchInterestSchema.safeParse({
      message: "I would like to contribute expertise in edge computing.",
    }).success,
    true,
  );
  assert.equal(
    researchInterestSchema.safeParse({ message: "Hi" }).success,
    false,
  );
});

test("only allows Industry owners to accept or decline requests", () => {
  assert.equal(
    researchInterestDecisionSchema.safeParse({ status: "ACCEPTED" }).success,
    true,
  );
  assert.equal(
    researchInterestDecisionSchema.safeParse({ status: "WITHDRAWN" }).success,
    false,
  );
});

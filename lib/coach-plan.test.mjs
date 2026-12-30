import assert from "node:assert/strict";
import { test } from "node:test";
import { isCoachPlanRequest, parseCoachPlan } from "./coach-plan.ts";

const valid = {
  completedTools: ["analyze_speech"],
  answers: [{ relevance: null, length: 40, fillerCount: 2 }],
  canCompareHistory: false,
};

test("accepts a plan request with counts and states only", () => {
  assert.equal(isCoachPlanRequest(valid), true);
  assert.equal(isCoachPlanRequest({ ...valid, answers: [{ relevance: "낮음", length: 0, fillerCount: 0 }] }), true);
});

test("rejects a plan request that carries answer text or any extra field", () => {
  assert.equal(isCoachPlanRequest({ ...valid, note: "x" }), false);
  assert.equal(isCoachPlanRequest({ ...valid, answers: [{ ...valid.answers[0], answer: "원문" }] }), false);
});

test("rejects malformed plan requests", () => {
  assert.equal(isCoachPlanRequest(null), false);
  assert.equal(isCoachPlanRequest({ ...valid, answers: [] }), false);
  assert.equal(isCoachPlanRequest({ ...valid, answers: Array(11).fill(valid.answers[0]) }), false);
  assert.equal(isCoachPlanRequest({ ...valid, completedTools: ["delete_records"] }), false);
  assert.equal(isCoachPlanRequest({ ...valid, completedTools: ["analyze_speech", "analyze_speech"] }), false);
  assert.equal(isCoachPlanRequest({ ...valid, canCompareHistory: "yes" }), false);
  assert.equal(isCoachPlanRequest({ ...valid, answers: [{ relevance: "합격", length: 1, fillerCount: 0 }] }), false);
});

test("only passes allow-listed tools or 종료", () => {
  assert.equal(parseCoachPlan({ next: "generate_feedback" }), "generate_feedback");
  assert.equal(parseCoachPlan({ next: "종료" }), "종료");
  for (const next of ["delete_records", "publish_post", "show_coach_report", "", null, 3]) {
    assert.equal(parseCoachPlan({ next }), null);
  }
  assert.equal(parseCoachPlan("generate_feedback"), null);
});

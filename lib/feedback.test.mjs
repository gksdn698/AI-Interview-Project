import assert from "node:assert/strict";
import { test } from "node:test";
import { isFeedbackResponse } from "./feedback.ts";

const item = {
  questionId: "q-1",
  relevance: "높음",
  assessment: "질문에 맞게 답했습니다.",
  strengths: ["사례가 구체적입니다."],
  missingPoints: ["결과 수치가 필요합니다."],
  fillerWordAdvice: "말버릇 후보가 확인되지 않았습니다.",
  nextStep: "결과를 수치로 덧붙이세요.",
  rewrittenAnswer: "개선된 답변",
};

test("requires a session summary alongside per-question feedback", () => {
  assert.equal(isFeedbackResponse({ items: [item] }), false);
  assert.equal(isFeedbackResponse({ summary: "강점과 보완점을 정리했습니다.", items: [item] }), true);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCustomQuestionSet, customPracticeUrl, isCustomQuestionSet, parseCustomQuestionSet } from "./custom-practice.ts";

test("builds a question set from review questions", () => {
  const set = buildCustomQuestionSet(" 카카오 ", [" 자기소개 해 주세요 ", "", "지원 동기는?"]);

  assert.deepEqual(set, {
    title: "카카오 질문",
    questions: [
      { id: "custom-1", text: "자기소개 해 주세요" },
      { id: "custom-2", text: "지원 동기는?" },
    ],
  });
  assert.equal(isCustomQuestionSet(set), true);
});

test("keeps at most five questions", () => {
  assert.equal(buildCustomQuestionSet("A", ["1", "2", "3", "4", "5", "6"]).questions.length, 5);
});

test("rejects malformed stored question sets", () => {
  assert.equal(parseCustomQuestionSet(null), null);
  assert.equal(parseCustomQuestionSet("not json"), null);
  assert.equal(parseCustomQuestionSet(JSON.stringify({ title: "A", questions: [] })), null);
  assert.equal(parseCustomQuestionSet(JSON.stringify({ title: "A", questions: [{ id: "q-1", text: "x" }] })), null);
  assert.equal(
    parseCustomQuestionSet(JSON.stringify({ title: "A", questions: [{ id: "custom-1", text: "x" }, { id: "custom-1", text: "y" }] })),
    null,
  );
});

test("builds an interview URL in standard mode with the custom source", () => {
  const url = new URL(customPracticeUrl({ interviewRole: "기타", interviewStage: "임원 면접" }), "http://x");

  assert.equal(url.pathname, "/interview");
  assert.equal(url.searchParams.get("role"), "개발");
  assert.equal(url.searchParams.get("type"), "인성");
  assert.equal(url.searchParams.get("mode"), "standard");
  assert.equal(url.searchParams.get("source"), "custom");
  assert.ok(url.searchParams.get("session"));
});

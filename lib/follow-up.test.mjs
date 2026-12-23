import assert from "node:assert/strict";
import { test } from "node:test";
import { followUpId, insertAfter, isFollowUpRequest, parseFollowUpOutput } from "./follow-up.ts";

const valid = {
  role: "개발",
  type: "인성",
  mode: "standard",
  question: "협업 중 의견이 달랐던 경험을 말씀해 주세요.",
  answer: "API 설계 방식을 두고 팀원과 의견이 달랐고, 근거 자료를 비교해 합의했습니다.",
};

test("accepts a well-formed follow-up request", () => {
  assert.equal(isFollowUpRequest(valid), true);
  assert.equal(isFollowUpRequest({ ...valid, mode: "pressure" }), true);
});

test("rejects requests with a too-short, too-long or missing answer", () => {
  assert.equal(isFollowUpRequest({ ...valid, answer: "네 했어요" }), false);
  // 앞뒤 공백은 글자 수에 넣지 않습니다.
  assert.equal(isFollowUpRequest({ ...valid, answer: "          가나다라마바" }), false);
  assert.equal(isFollowUpRequest({ ...valid, answer: "  가나다라마바사아자차  " }), true);
  assert.equal(isFollowUpRequest({ ...valid, answer: "가".repeat(5001) }), false);
  assert.equal(isFollowUpRequest({ ...valid, answer: undefined }), false);
});

test("rejects requests with a bad question or interview options", () => {
  assert.equal(isFollowUpRequest({ ...valid, question: "   " }), false);
  assert.equal(isFollowUpRequest({ ...valid, question: "가".repeat(501) }), false);
  assert.equal(isFollowUpRequest({ ...valid, role: "마케팅" }), false);
  assert.equal(isFollowUpRequest({ ...valid, type: "토론" }), false);
  assert.equal(isFollowUpRequest({ ...valid, mode: "fast" }), false);
  assert.equal(isFollowUpRequest(null), false);
});

test("parses the AI output and tidies whitespace", () => {
  assert.equal(
    parseFollowUpOutput({ question: "  그때 비교한 근거 자료는\n어떤 것이었나요?  " }),
    "그때 비교한 근거 자료는 어떤 것이었나요?",
  );
});

test("rejects AI output that is missing, too short or too long", () => {
  assert.equal(parseFollowUpOutput({}), null);
  assert.equal(parseFollowUpOutput({ question: 3 }), null);
  assert.equal(parseFollowUpOutput({ question: "왜요?" }), null);
  assert.equal(parseFollowUpOutput({ question: "가".repeat(201) }), null);
  assert.equal(parseFollowUpOutput("질문"), null);
});

test("builds follow-up ids that fit the 64-character database limit", () => {
  assert.equal(followUpId("dev-personality-02"), "dev-personality-02-follow-up");
  assert.ok(followUpId("x".repeat(100)).length <= 64);
});

test("inserts right after the given index without changing the input", () => {
  const items = ["a", "b", "c"];
  assert.deepEqual(insertAfter(items, 0, "a2"), ["a", "a2", "b", "c"]);
  assert.deepEqual(insertAfter(items, 2, "c2"), ["a", "b", "c", "c2"]);
  assert.deepEqual(items, ["a", "b", "c"]);
});

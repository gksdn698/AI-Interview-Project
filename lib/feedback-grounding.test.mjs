import assert from "node:assert/strict";
import { test } from "node:test";
import { groundFillerWordAdvice } from "./feedback-grounding.ts";

test("replaces advice that names a filler absent from the answer", () => {
  const advice = groundFillerWordAdvice("‘그냥’을 반복하니 줄여 보세요.", "야 야 하다 잘했습니다.");

  assert.doesNotMatch(advice, /그냥/);
  assert.match(advice, /같은 단어 반복 1회/);
});

test("keeps advice grounded in filler words present in the answer", () => {
  const advice = "‘그냥’을 줄여 보세요.";

  assert.equal(groundFillerWordAdvice(advice, "그냥 그렇게 했습니다."), advice);
});

test("does not treat a filler word embedded in a longer word as a counted filler", () => {
  const advice = groundFillerWordAdvice("‘그냥’을 줄여 보세요.", "그냥이 아니라 다른 이유였습니다.");

  assert.doesNotMatch(advice, /그냥/);
});

test("replaces repetition advice when the answer has no repeated adjacent words", () => {
  const advice = groundFillerWordAdvice("같은 단어 반복을 줄여 보세요.", "저는 문제를 해결했습니다.");

  assert.doesNotMatch(advice, /반복/);
  assert.match(advice, /확인되지 않았어요/);
});

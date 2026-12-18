import assert from "node:assert/strict";
import { test } from "node:test";
import { groundFillerWordAdvice, normalizeFillerTerminology } from "./feedback-grounding.ts";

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

test("restores a quoted filler word that the model truncated", () => {
  const advice = groundFillerWordAdvice("‘약’을 2회 사용했어요. 줄여 보세요.", "약간 긴장해서 약간 빨랐습니다.");

  assert.equal(advice, "‘약간’을 2회 사용했어요. 줄여 보세요.");
});

test("does not rewrite unquoted 약 meaning approximately", () => {
  const advice = "‘음’을 약 2회 반복했어요.";

  assert.equal(groundFillerWordAdvice(advice, "음 저는 음 했습니다. 약간 떨렸어요."), advice);
});

test("keeps ordinary sentences that contain one-syllable filler words", () => {
  const advice = "‘음’을 줄이고 좀 더 구체적으로 말해 보세요.";

  assert.equal(groundFillerWordAdvice(advice, "음 저는 개발을 맡았습니다."), advice);
});

test("replaces quoted one-syllable fillers that were not counted", () => {
  const advice = groundFillerWordAdvice("‘뭐’를 자주 써요.", "음 저는 개발을 맡았습니다.");

  assert.match(advice, /‘음’ 1회/);
  assert.doesNotMatch(advice, /뭐/);
});

test("rewrites 군소음 to 추임새", () => {
  assert.equal(normalizeFillerTerminology("요약: 군소음 사용이 잦아요."), "요약: 추임새 사용이 잦아요.");
});

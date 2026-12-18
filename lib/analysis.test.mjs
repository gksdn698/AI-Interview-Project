import assert from "node:assert/strict";
import { test } from "node:test";
import { countFillerWords } from "./analysis.ts";

test("counts repeated adjacent words separately from filler words", () => {
  const counts = countFillerWords("야 야 하다 왜 왜 왜 그냥");

  assert.equal(counts["반복어"], 3);
  assert.equal(counts["그냥"], 1);
  assert.equal(counts["음"], 0);
});

test("does not count the same word when it is not adjacent", () => {
  assert.equal(countFillerWords("야 하다 야 하다")["반복어"], 0);
});

test("counts newly added filler words as standalone words", () => {
  const counts = countFillerWords("뭐랄까 저는 뭐 좀 아무튼 해결했습니다. 뭐가 문제였냐면 좀더 봐야 했어요.");

  assert.equal(counts["뭐랄까"], 1);
  assert.equal(counts["뭐"], 1);
  assert.equal(counts["좀"], 1);
  assert.equal(counts["아무튼"], 1);
});

test("counts 그 only when it is used as a hesitation", () => {
  assert.equal(countFillerWords("그 프로젝트에서 그 결과를 냈습니다.")["그"], 0);
  assert.equal(countFillerWords("그, 저는 그… 개발을 맡았고 그")["그"], 3);
  assert.equal(countFillerWords("그 음 저는 어 그 그 프로젝트를")["그"], 3);
});

test("does not double count repeated fillers as repeated words", () => {
  const counts = countFillerWords("음 음 저는 어 어 어 했습니다");

  assert.equal(counts["음"], 2);
  assert.equal(counts["어"], 3);
  assert.equal(counts["반복어"], 0);
});

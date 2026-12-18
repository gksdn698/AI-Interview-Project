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

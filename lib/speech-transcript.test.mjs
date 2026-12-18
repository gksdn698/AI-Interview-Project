import assert from "node:assert/strict";
import { test } from "node:test";
import { splitTranscriptSegments, updateTranscriptSegments } from "./speech-transcript.ts";

test("replaces a changed interim result instead of appending each revision", () => {
  const first = updateTranscriptSegments([], [
    { transcript: "두 번씩", isFinal: true },
    { transcript: "왜", isFinal: false },
  ], 0);
  const revised = updateTranscriptSegments(first, [
    { transcript: "두 번씩", isFinal: true },
    { transcript: "왜 왜", isFinal: false },
  ], 1);

  assert.deepEqual(splitTranscriptSegments(revised), {
    finalText: "두 번씩",
    interimText: "왜 왜",
  });
});

test("commits a finalized result once when the browser revises its result list", () => {
  const interim = updateTranscriptSegments([], [
    { transcript: "저는", isFinal: true },
    { transcript: "두 번", isFinal: false },
  ], 0);
  const finalized = updateTranscriptSegments(interim, [
    { transcript: "저는", isFinal: true },
    { transcript: "두 번씩", isFinal: true },
  ], 1);

  assert.equal(splitTranscriptSegments(finalized).finalText, "저는 두 번씩");
});

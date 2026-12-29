import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { questionAudioUrl } from "./question-audio.ts";
import { listQuestionLines } from "../scripts/question-lines.mjs";

const manifest = JSON.parse(readFileSync(new URL("../data/question-audio.json", import.meta.url), "utf8"));

test("uses a file only when the question text is unchanged", () => {
  const sample = { "dev-job-01": { text: "질문", voice: "Kore" } };
  assert.equal(questionAudioUrl(sample, { id: "dev-job-01", text: "질문" }), "/question-audio/dev-job-01.mp3");
  assert.equal(questionAudioUrl(sample, { id: "dev-job-01", text: "바뀐 질문" }), null);
  assert.equal(questionAudioUrl(sample, { id: "dev-job-01-follow-up", text: "질문" }), null);
  assert.equal(questionAudioUrl(sample, { id: "toString", text: "질문" }), null);
});

test("lists every fixed question once with one voice per interviewer", () => {
  const lines = listQuestionLines();
  assert.equal(lines.length, 78);
  assert.equal(new Set(lines.map((line) => line.id)).size, 78);
  assert.equal(new Set(lines.map((line) => line.voice)).size, 4);
});

test("every fixed question has a recorded file for its current text and voice", () => {
  for (const { id, text, voice } of listQuestionLines()) assert.deepEqual(manifest[id], { text, voice }, id);
  for (const id of Object.keys(manifest)) {
    assert.ok(existsSync(new URL(`../public/question-audio/${id}.mp3`, import.meta.url)), id);
  }
});

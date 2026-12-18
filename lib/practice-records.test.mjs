import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPracticeRecordPayload } from "./practice-records.ts";

const questions = [{ id: "q-1" }, { id: "q-2" }];

test("stores voice metrics but omits answer text and metrics for typed answers", () => {
  const answerText = "음 어 저는 문제를 해결했습니다";
  const typedAnswer = "이 답변은 저장하지 않아요";
  const payload = buildPracticeRecordPayload({
    role: "개발",
    type: "인성",
    mode: "standard",
    questions,
    answers: [answerText, typedAnswer],
    answerModes: ["voice", "text"],
    speechDurations: [10, 0],
  });

  assert.equal(payload.session.question_count, 2);
  assert.equal(payload.records[0].answer_mode, "voice");
  assert.equal(payload.records[0].duration_sec, 10);
  assert.equal(payload.records[0].filler_total, 2);
  assert.equal(payload.records[1].answer_mode, "text");
  assert.equal(payload.records[1].speed_spm, null);
  assert.equal(payload.records[1].filler_counts, null);
  assert.equal(payload.records[1].duration_sec, null);
  assert.equal(JSON.stringify(payload).includes(answerText), false);
  assert.equal(JSON.stringify(payload).includes(typedAnswer), false);
});

test("does not save generated pressure question IDs", () => {
  const payload = buildPracticeRecordPayload({
    role: "개발",
    type: "인성",
    mode: "pressure",
    questions: [{ id: "generated-question-id" }],
    answers: ["답변"],
    answerModes: ["text"],
    speechDurations: [0],
  });

  assert.equal(payload.records[0].question_id, null);
});

test("rejects session sizes outside the database constraint", () => {
  assert.throws(
    () =>
      buildPracticeRecordPayload({
        role: "개발",
        type: "인성",
        mode: "standard",
        questions: [],
        answers: [],
        answerModes: [],
        speechDurations: [],
      }),
    /질문 수/,
  );
});

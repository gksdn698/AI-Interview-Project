import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPracticeRecordPayload, hasAnyAnswer } from "./practice-records.ts";

const questions = [
  { id: "q-1", text: "첫 번째 질문" },
  { id: "q-2", text: "두 번째 질문" },
];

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
    includeMetrics: true,
    includeContent: false,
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
    includeMetrics: true,
    includeContent: false,
  });

  assert.equal(payload.records[0].question_id, null);
});

test("stores question, answer, and AI feedback only with content consent", () => {
  const feedback = {
    summary: "핵심 사례는 명확하고 결과 수치가 더 필요해요.",
    items: [{
      questionId: "q-1",
      relevance: "높음",
      assessment: "질문에 맞는 사례를 들었습니다.",
      strengths: ["구체적인 역할 설명"],
      missingPoints: ["측정 가능한 결과"],
      fillerWordAdvice: "말버릇 후보가 확인되지 않았어요.",
      nextStep: "결과를 수치로 덧붙이세요.",
      rewrittenAnswer: "개선된 답변",
    }],
  };
  const payload = buildPracticeRecordPayload({
    role: "개발",
    type: "직무",
    mode: "standard",
    questions: [questions[0]],
    answers: ["실제 답변"],
    answerModes: ["text"],
    speechDurations: [0],
    includeMetrics: false,
    includeContent: true,
    feedback,
  });

  assert.equal(payload.session.ai_feedback_summary, feedback.summary);
  assert.equal(payload.session.avg_speed_spm, null);
  assert.equal(payload.records[0].question_text, "첫 번째 질문");
  assert.equal(payload.records[0].answer_text, "실제 답변");
  assert.deepEqual(payload.records[0].feedback, feedback.items[0]);
  assert.equal(payload.records[0].speed_spm, null);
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
        includeMetrics: true,
        includeContent: false,
      }),
    /질문 수/,
  );
});

test("refuses to build a session when every answer is empty", () => {
  assert.equal(hasAnyAnswer(["", "   ", "\n"]), false);
  assert.equal(hasAnyAnswer(["", "답변"]), true);
  assert.throws(
    () =>
      buildPracticeRecordPayload({
        role: "개발",
        type: "인성",
        mode: "standard",
        questions,
        answers: ["", "  "],
        answerModes: ["text", "voice"],
        speechDurations: [0, 3],
        includeMetrics: true,
        includeContent: true,
      }),
    /답변이 하나도 없어/,
  );
});

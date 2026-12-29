import assert from "node:assert/strict";
import { test } from "node:test";
import { interviewTypes, roles } from "./interview-options.ts";
import {
  getPreparedPressureQuestionPool,
  getPreparedPressureQuestionSet,
  listPreparedPressureQuestions,
  isPressureQuestionSet,
} from "./pressure-questions.ts";

test("provides ten distinct prepared questions for every role and interview type", () => {
  const questionSets = new Set();

  for (const role of roles) {
    for (const type of interviewTypes) {
      const pool = getPreparedPressureQuestionPool(role.value, type.value);
      const questionSet = getPreparedPressureQuestionSet(role.value, type.value);

      assert.equal(pool.length, 10);
      assert.equal(new Set(pool).size, 10);
      assert.equal(isPressureQuestionSet(questionSet), true);
      assert.equal(questionSet.questions.length, 3);
      assert.equal(new Set(questionSet.questions.map((question) => question.id)).size, 3);
      assert.equal(new Set(questionSet.questions.map((question) => question.text)).size, 3);
      assert.ok(questionSet.questions.every((question) => pool.includes(question.text)));
      questionSets.add(questionSet.questions.map((question) => question.text).join("\n"));
    }
  }

  assert.equal(questionSets.size, roles.length * interviewTypes.length);
});

test("selects different samples from the same prepared question pool", () => {
  const firstSample = getPreparedPressureQuestionSet("개발", "인성", () => 0);
  const lastSample = getPreparedPressureQuestionSet("개발", "인성", () => 0.999999);

  assert.notDeepEqual(
    firstSample.questions.map((question) => question.text),
    lastSample.questions.map((question) => question.text),
  );
});

test("gives each interviewer one of their own questions, in panel order", () => {
  const all = listPreparedPressureQuestions("PM", "직무");
  for (const value of [0, 0.5, 0.999999]) {
    const { questions } = getPreparedPressureQuestionSet("PM", "직무", () => value);
    const speakers = questions.map(({ id }) => all.find((question) => question.id === id).speakerIndex);
    assert.deepEqual(speakers, [0, 1, 2]);
  }
});

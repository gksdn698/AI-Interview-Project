import assert from "node:assert/strict";
import { test } from "node:test";
import { interviewTypes, roles } from "./interview-options.ts";
import { getPreparedPressureQuestionSet, isPressureQuestionSet } from "./pressure-questions.ts";

test("provides three distinct prepared questions for every role and interview type", () => {
  const questionSets = new Set();

  for (const role of roles) {
    for (const type of interviewTypes) {
      const questionSet = getPreparedPressureQuestionSet(role.value, type.value);

      assert.equal(isPressureQuestionSet(questionSet), true);
      assert.equal(questionSet.questions.length, 3);
      assert.equal(new Set(questionSet.questions.map((question) => question.id)).size, 3);
      assert.equal(new Set(questionSet.questions.map((question) => question.text)).size, 3);
      questionSets.add(questionSet.questions.map((question) => question.text).join("\n"));
    }
  }

  assert.equal(questionSets.size, roles.length * interviewTypes.length);
});

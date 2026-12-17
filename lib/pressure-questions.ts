export type GeneratedPressureQuestion = {
  id: string;
  text: string;
};

export type GeneratedPressureQuestionSet = {
  questions: GeneratedPressureQuestion[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isGeneratedPressureQuestionSet(value: unknown): value is GeneratedPressureQuestionSet {
  if (!isRecord(value) || !Array.isArray(value.questions) || value.questions.length !== 3) return false;
  const ids = new Set<string>();

  for (const question of value.questions) {
    if (
      !isRecord(question) ||
      typeof question.id !== "string" ||
      question.id.length === 0 ||
      typeof question.text !== "string" ||
      question.text.trim().length === 0 ||
      question.text.length > 300 ||
      ids.has(question.id)
    ) {
      return false;
    }
    ids.add(question.id);
  }

  return true;
}

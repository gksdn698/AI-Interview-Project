import type { InterviewMode, InterviewRole, InterviewType } from "@/lib/interview-options";

export type FeedbackRequest = {
  role: InterviewRole;
  type: InterviewType;
  mode: InterviewMode;
  items: {
    questionId: string;
    question: string;
    answer: string;
    speechDurationSec: number;
  }[];
};

export type QuestionFeedback = {
  questionId: string;
  relevance: "높음" | "보통" | "낮음";
  assessment: string;
  strengths: string[];
  missingPoints: string[];
  fillerWordAdvice: string;
  nextStep: string;
  rewrittenAnswer: string;
};

export type FeedbackResponse = {
  summary: string;
  items: QuestionFeedback[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isQuestionFeedback(value: unknown): value is QuestionFeedback {
  if (!isRecord(value)) return false;
  return (
    typeof value.questionId === "string" &&
    (value.relevance === "높음" || value.relevance === "보통" || value.relevance === "낮음") &&
    typeof value.assessment === "string" &&
    value.assessment.trim().length > 0 &&
    Array.isArray(value.strengths) &&
    value.strengths.length > 0 &&
    value.strengths.every((point) => typeof point === "string" && point.trim().length > 0) &&
    Array.isArray(value.missingPoints) &&
    value.missingPoints.length > 0 &&
    value.missingPoints.every((point) => typeof point === "string" && point.trim().length > 0) &&
    typeof value.fillerWordAdvice === "string" &&
    value.fillerWordAdvice.trim().length > 0 &&
    typeof value.nextStep === "string" &&
    value.nextStep.trim().length > 0 &&
    typeof value.rewrittenAnswer === "string" &&
    value.rewrittenAnswer.trim().length > 0
  );
}

export function isFeedbackResponse(value: unknown): value is FeedbackResponse {
  return (
    isRecord(value) &&
    typeof value.summary === "string" &&
    value.summary.trim().length > 0 &&
    Array.isArray(value.items) &&
    value.items.every(isQuestionFeedback)
  );
}

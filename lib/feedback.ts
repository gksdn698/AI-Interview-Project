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
  items: QuestionFeedback[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isFeedbackResponse(value: unknown): value is FeedbackResponse {
  if (!isRecord(value) || !Array.isArray(value.items)) return false;

  return value.items.every((item) => {
    if (!isRecord(item)) return false;
    return (
      typeof item.questionId === "string" &&
      (item.relevance === "높음" || item.relevance === "보통" || item.relevance === "낮음") &&
      typeof item.assessment === "string" &&
      item.assessment.trim().length > 0 &&
      Array.isArray(item.strengths) &&
      item.strengths.length > 0 &&
      item.strengths.every((point) => typeof point === "string" && point.trim().length > 0) &&
      Array.isArray(item.missingPoints) &&
      item.missingPoints.length > 0 &&
      item.missingPoints.every((point) => typeof point === "string" && point.trim().length > 0) &&
      typeof item.fillerWordAdvice === "string" &&
      item.fillerWordAdvice.trim().length > 0 &&
      typeof item.nextStep === "string" &&
      item.nextStep.trim().length > 0 &&
      typeof item.rewrittenAnswer === "string" &&
      item.rewrittenAnswer.trim().length > 0
    );
  });
}

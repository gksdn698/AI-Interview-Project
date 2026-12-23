// AI 꼬리질문: 방금 한 답변을 보고 면접관처럼 한 번 더 파고드는 질문을 만듭니다.
// 이용자가 "AI 꼬리질문 받기"를 누를 때만 질문과 답변이 Gemini로 갑니다.

import {
  isInterviewMode,
  isInterviewRole,
  isInterviewType,
  type InterviewMode,
  type InterviewRole,
  type InterviewType,
} from "./interview-options.ts";

export const FOLLOW_UP_QUESTION_MAX = 500;
export const FOLLOW_UP_ANSWER_MAX = 5000;
/** 이보다 짧은 답변은 파고들 내용이 없어 꼬리질문을 만들지 않습니다. */
export const FOLLOW_UP_ANSWER_MIN = 10;
/** AI가 만든 꼬리질문의 글자 수 범위. */
export const FOLLOW_UP_OUTPUT_MIN = 5;
export const FOLLOW_UP_OUTPUT_MAX = 200;

export type FollowUpRequest = {
  role: InterviewRole;
  type: InterviewType;
  mode: InterviewMode;
  question: string;
  answer: string;
};

export type FollowUpResponse = { question: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isFollowUpRequest(value: unknown): value is FollowUpRequest {
  if (!isRecord(value)) return false;
  const { role, type, mode, question, answer } = value;
  return (
    isInterviewRole(role) &&
    isInterviewType(type) &&
    isInterviewMode(mode) &&
    typeof question === "string" &&
    question.trim().length > 0 &&
    question.length <= FOLLOW_UP_QUESTION_MAX &&
    typeof answer === "string" &&
    answer.trim().length >= FOLLOW_UP_ANSWER_MIN &&
    answer.length <= FOLLOW_UP_ANSWER_MAX
  );
}

/** AI 응답에서 꼬리질문을 꺼냅니다. 형식이 틀리거나 너무 짧거나 길면 null. */
export function parseFollowUpOutput(value: unknown): string | null {
  if (!isRecord(value) || typeof value.question !== "string") return null;
  const question = value.question.replace(/\s+/g, " ").trim();
  if (question.length < FOLLOW_UP_OUTPUT_MIN || question.length > FOLLOW_UP_OUTPUT_MAX) return null;
  return question;
}

export function isFollowUpResponse(value: unknown): value is FollowUpResponse {
  return parseFollowUpOutput(value) !== null;
}

/** 꼬리질문의 id. 원래 질문 id 뒤에 붙여 DB 제한(64자)을 넘지 않게 자릅니다. */
export function followUpId(parentId: string): string {
  return `${parentId.slice(0, 54)}-follow-up`;
}

/**
 * 질문 목록에서 index 바로 뒤에 꼬리질문을 끼워 넣습니다.
 * 답변·답변 방식·말한 시간 배열도 같은 자리에 빈 칸을 넣어 순서를 맞춥니다.
 */
export function insertAfter<T>(items: readonly T[], index: number, item: T): T[] {
  const next = [...items];
  next.splice(index + 1, 0, item);
  return next;
}

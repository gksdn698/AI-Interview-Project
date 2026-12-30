// 면접 코치 Agent의 "다음 도구 판단" 요청과 응답 형식 (브라우저와 서버가 함께 씀).
// 판단에는 수치와 상태만 보냅니다. 질문·답변 원문과 지난 연습 수치는 넣지 않습니다.

import type { QuestionFeedback } from "./feedback.ts";

/** AI가 고를 수 있는 도구. 게시·공유·저장·삭제 도구는 만들지 않았으므로 고를 수 없습니다. */
export const COACH_TOOLS = [
  "analyze_speech",
  "generate_feedback",
  "generate_follow_up",
  "compare_history",
] as const;
export type CoachTool = (typeof COACH_TOOLS)[number];

export const COACH_FINISH = "종료" as const;
export type CoachNext = CoachTool | typeof COACH_FINISH;

export const COACH_MAX_ANSWERS = 10;
const LENGTH_MAX = 5000;

export type CoachPlanRequest = {
  completedTools: CoachTool[];
  answers: {
    relevance: QuestionFeedback["relevance"] | null;
    length: number;
    fillerCount: number;
  }[];
  canCompareHistory: boolean;
};

export type CoachPlanResponse = { next: CoachNext };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= LENGTH_MAX;
}

export function isCoachTool(value: unknown): value is CoachTool {
  return (COACH_TOOLS as readonly unknown[]).includes(value);
}

/** 정해진 항목만 받습니다. 답변 원문 같은 다른 항목이 섞여 있으면 거부합니다. */
export function isCoachPlanRequest(value: unknown): value is CoachPlanRequest {
  if (!isRecord(value) || !hasOnlyKeys(value, ["completedTools", "answers", "canCompareHistory"])) return false;
  const { completedTools, answers, canCompareHistory } = value;
  return (
    Array.isArray(completedTools) &&
    completedTools.every(isCoachTool) &&
    new Set(completedTools).size === completedTools.length &&
    Array.isArray(answers) &&
    answers.length > 0 &&
    answers.length <= COACH_MAX_ANSWERS &&
    answers.every(
      (answer) =>
        isRecord(answer) &&
        hasOnlyKeys(answer, ["relevance", "length", "fillerCount"]) &&
        (answer.relevance === null ||
          answer.relevance === "높음" ||
          answer.relevance === "보통" ||
          answer.relevance === "낮음") &&
        isCount(answer.length) &&
        isCount(answer.fillerCount),
    ) &&
    typeof canCompareHistory === "boolean"
  );
}

/** 허용 목록의 도구 이름이나 "종료"만 통과시킵니다. 그 밖의 값은 null. */
export function parseCoachPlan(value: unknown): CoachNext | null {
  if (!isRecord(value)) return null;
  return value.next === COACH_FINISH || isCoachTool(value.next) ? value.next : null;
}

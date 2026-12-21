// 커뮤니티 면접 후기의 "받은 질문"으로 면접 연습을 시작합니다.
// 질문은 현재 탭의 sessionStorage에 잠시 두고(압박 면접과 같은 방식), 일반 면접 모드로 진행합니다.

import { CUSTOM_QUESTION_ID_PREFIX, CUSTOM_QUESTIONS_STORAGE_KEY } from "./interview-options.ts";
import { practiceSetupFor, REVIEW_QUESTIONS_MAX, type InterviewStage, type ReviewRole } from "./posts.ts";

export type CustomQuestionSet = {
  /** 면접 화면 위쪽에 보여 줄 이름. 예: "카카오 면접 후기 질문" */
  title: string;
  questions: { id: string; text: string }[];
};

const CUSTOM_QUESTION_TEXT_MAX = 300;
const CUSTOM_TITLE_MAX = 80;

export function buildCustomQuestionSet(companyName: string | null, questions: readonly string[]): CustomQuestionSet {
  const cleaned = questions.map((q) => q.trim()).filter(Boolean).slice(0, REVIEW_QUESTIONS_MAX);
  return {
    title: `${(companyName ?? "").trim() || "면접 후기"} 질문`.slice(0, CUSTOM_TITLE_MAX),
    questions: cleaned.map((text, index) => ({ id: `${CUSTOM_QUESTION_ID_PREFIX}${index + 1}`, text })),
  };
}

export function isCustomQuestionSet(value: unknown): value is CustomQuestionSet {
  if (typeof value !== "object" || value === null) return false;
  const set = value as Record<string, unknown>;
  if (typeof set.title !== "string" || set.title.length === 0 || set.title.length > CUSTOM_TITLE_MAX) return false;
  if (!Array.isArray(set.questions) || set.questions.length < 1 || set.questions.length > REVIEW_QUESTIONS_MAX) return false;
  const ids = new Set<string>();
  for (const q of set.questions) {
    if (typeof q !== "object" || q === null) return false;
    const { id, text } = q as Record<string, unknown>;
    if (typeof id !== "string" || !id.startsWith(CUSTOM_QUESTION_ID_PREFIX) || ids.has(id)) return false;
    if (typeof text !== "string" || text.trim().length === 0 || text.length > CUSTOM_QUESTION_TEXT_MAX) return false;
    ids.add(id);
  }
  return true;
}

/** 저장된 값을 읽어 질문 세트로. 형식이 맞지 않으면 null. */
export function parseCustomQuestionSet(value: string | null): CustomQuestionSet | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return isCustomQuestionSet(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** 면접 화면 주소. source=custom이면 면접 화면이 sessionStorage의 질문을 씁니다. */
export function customPracticeUrl(review: { interviewRole: ReviewRole | null; interviewStage: InterviewStage | null }) {
  const { role, type } = practiceSetupFor(review);
  const params = new URLSearchParams({
    role,
    type,
    mode: "standard",
    source: "custom",
    session: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
  });
  return `/interview?${params.toString()}`;
}

/** 브라우저 전용: 질문을 현재 탭에 넘겨 두고 이동할 주소를 돌려줍니다. */
export function startCustomPractice(
  review: { companyName: string | null; interviewRole: ReviewRole | null; interviewStage: InterviewStage | null },
  questions: readonly string[],
): string {
  const set = buildCustomQuestionSet(review.companyName, questions);
  if (set.questions.length === 0) throw new Error("연습할 질문이 없어요.");
  try {
    window.sessionStorage.setItem(CUSTOM_QUESTIONS_STORAGE_KEY, JSON.stringify(set));
  } catch {
    throw new Error("질문을 현재 탭에 임시 저장할 수 없어요. 브라우저 설정을 확인해 주세요.");
  }
  return customPracticeUrl(review);
}

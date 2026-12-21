// 커뮤니티 게시판: 벨리데이션과 권한 판단.
// 규칙은 supabase/migrations/20261221000100_posts.sql, 20261221000200_company_reviews.sql의
// 제약 조건·RLS 정책과 같게 유지합니다. 화면에서 먼저 안내하고, 최종 판단은 DB가 합니다.

import type { InterviewRole, InterviewType } from "./interview-options.ts";

export const BOARDS = ["notice", "review"] as const;
export type Board = (typeof BOARDS)[number];

export const BOARD_LABELS: Record<Board, string> = {
  notice: "공지사항",
  review: "면접 후기",
};

export const POST_TITLE_MAX = 100;
export const POST_BODY_MAX = 5000;
export const COMPANY_NAME_MAX = 50;
export const REVIEW_QUESTIONS_MAX = 5;
export const REVIEW_QUESTION_MAX = 200;
/** 이보다 이전 달은 받지 않습니다 (DB와 같음). */
export const INTERVIEW_MONTH_MIN = "2000-01";

export const REVIEW_ROLES = ["개발", "PM", "디자인", "기타"] as const;
export type ReviewRole = (typeof REVIEW_ROLES)[number];

export const INTERVIEW_STAGES = ["1차 면접", "2차 면접", "최종 면접", "기술 면접", "인성 면접", "임원 면접", "기타"] as const;
export type InterviewStage = (typeof INTERVIEW_STAGES)[number];

export const INTERVIEW_RESULTS = ["합격", "불합격", "결과 대기"] as const;
export type InterviewResult = (typeof INTERVIEW_RESULTS)[number];

export type PostInput = {
  board: Board;
  title: string;
  body: string;
  isPinned?: boolean;
  // 면접 후기에서만 씁니다.
  companyName?: string;
  interviewRole?: ReviewRole | null;
  /** "YYYY-MM" */
  interviewMonth?: string;
  interviewStage?: InterviewStage | null;
  interviewResult?: InterviewResult | null;
  difficulty?: number | null;
  questions?: readonly string[];
};

export type PostField =
  | "board"
  | "title"
  | "body"
  | "isPinned"
  | "companyName"
  | "interviewRole"
  | "interviewMonth"
  | "interviewStage"
  | "interviewResult"
  | "difficulty"
  | "questions";
export type PostErrors = Partial<Record<PostField, string>>;

/** 글을 보는 사람. 로그인하지 않았거나 가입을 마치지 않았으면 null. */
export type PostViewer = { userId: string; isAdmin: boolean } | null;

function includes<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

export function isBoard(value: unknown): value is Board {
  return includes(BOARDS, value);
}
export const isReviewRole = (value: unknown): value is ReviewRole => includes(REVIEW_ROLES, value);
export const isInterviewStage = (value: unknown): value is InterviewStage => includes(INTERVIEW_STAGES, value);
export const isInterviewResult = (value: unknown): value is InterviewResult => includes(INTERVIEW_RESULTS, value);

/** 비어 있는 질문 칸은 빼고, 앞뒤 공백을 지운 질문 목록. */
export function cleanQuestions(questions: readonly string[] | undefined): string[] {
  return (questions ?? []).map((q) => q.trim()).filter(Boolean);
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** 입력값을 확인해 칸별 안내 문구를 돌려줍니다. 문제가 없으면 빈 객체. now는 테스트용. */
export function validatePost(input: PostInput, now: Date = new Date()): PostErrors {
  const errors: PostErrors = {};
  const title = input.title.trim();
  const body = input.body.trim();

  if (!isBoard(input.board)) errors.board = "게시판을 골라 주세요.";

  if (!title) errors.title = "제목을 입력해 주세요.";
  else if (title.length > POST_TITLE_MAX) errors.title = `제목은 ${POST_TITLE_MAX}자까지 쓸 수 있어요.`;

  if (!body) errors.body = "내용을 입력해 주세요.";
  else if (body.length > POST_BODY_MAX) errors.body = `내용은 ${POST_BODY_MAX.toLocaleString("ko-KR")}자까지 쓸 수 있어요.`;

  if (input.isPinned && input.board !== "notice") errors.isPinned = "상단 고정은 공지사항에만 쓸 수 있어요.";

  if (input.board !== "review") return errors;

  const company = (input.companyName ?? "").trim();
  if (!company) errors.companyName = "회사 이름을 입력해 주세요.";
  else if (company.length > COMPANY_NAME_MAX) errors.companyName = `회사 이름은 ${COMPANY_NAME_MAX}자까지 쓸 수 있어요.`;

  if (!input.interviewRole) errors.interviewRole = "지원한 직무를 골라 주세요.";
  else if (!isReviewRole(input.interviewRole)) errors.interviewRole = "직무를 다시 골라 주세요.";

  const month = input.interviewMonth ?? "";
  if (!month) errors.interviewMonth = "면접 본 달을 골라 주세요.";
  else if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) errors.interviewMonth = "면접 본 달을 다시 골라 주세요.";
  else if (month < INTERVIEW_MONTH_MIN) errors.interviewMonth = "2000년 이후의 면접만 쓸 수 있어요.";
  else if (month > monthKey(now)) errors.interviewMonth = "아직 오지 않은 달은 고를 수 없어요.";

  if (input.interviewStage != null && !isInterviewStage(input.interviewStage)) {
    errors.interviewStage = "면접 단계를 다시 골라 주세요.";
  }
  if (input.interviewResult != null && !isInterviewResult(input.interviewResult)) {
    errors.interviewResult = "결과를 다시 골라 주세요.";
  }
  if (input.difficulty != null && !(Number.isInteger(input.difficulty) && input.difficulty >= 1 && input.difficulty <= 5)) {
    errors.difficulty = "난이도는 1~5 중에서 골라 주세요.";
  }

  const questions = cleanQuestions(input.questions);
  if (questions.length > REVIEW_QUESTIONS_MAX) {
    errors.questions = `받은 질문은 ${REVIEW_QUESTIONS_MAX}개까지 쓸 수 있어요.`;
  } else {
    const longIndex = questions.findIndex((q) => q.length > REVIEW_QUESTION_MAX);
    if (longIndex >= 0) errors.questions = `${longIndex + 1}번째 질문이 너무 길어요. ${REVIEW_QUESTION_MAX}자까지 쓸 수 있어요.`;
  }

  return errors;
}

export function hasPostErrors(errors: PostErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** DB에 보낼 값. 앞뒤 공백을 지우고, 게시판에 맞지 않는 값은 비웁니다. */
export function toPostRow(input: PostInput) {
  const isReview = input.board === "review";
  return {
    board: input.board,
    title: input.title.trim(),
    body: input.body.trim(),
    is_pinned: input.board === "notice" ? Boolean(input.isPinned) : false,
    company_name: isReview ? (input.companyName ?? "").trim() || null : null,
    interview_role: isReview ? input.interviewRole ?? null : null,
    interview_month: isReview && input.interviewMonth ? `${input.interviewMonth}-01` : null,
    interview_stage: isReview ? input.interviewStage ?? null : null,
    interview_result: isReview ? input.interviewResult ?? null : null,
    difficulty: isReview ? input.difficulty ?? null : null,
    questions: isReview ? cleanQuestions(input.questions) : [],
  };
}

/** "2026-11-01" → "2026년 11월" */
export function formatInterviewMonth(value: string | null): string | null {
  const match = value?.match(/^(\d{4})-(\d{2})/);
  return match ? `${match[1]}년 ${Number(match[2])}월` : null;
}

/** 화면에 보여 줄 작성자 이름. 공지사항은 관리자만 쓰므로 닉네임 대신 "관리자"로 보여 줍니다. */
export function displayAuthor(post: { board: Board; authorNickname: string }): string {
  return post.board === "notice" ? "관리자" : post.authorNickname;
}

/**
 * 후기의 질문으로 면접 연습을 시작할 때 쓸 직무·유형.
 * 연습 화면은 개발/PM/디자인과 인성/직무만 알아서, '기타' 직무는 개발로,
 * 인성·임원 면접은 인성, 나머지 단계는 직무 면접으로 맞춥니다.
 */
export function practiceSetupFor(review: {
  interviewRole: ReviewRole | null;
  interviewStage: InterviewStage | null;
}): { role: InterviewRole; type: InterviewType } {
  const role: InterviewRole =
    review.interviewRole === "PM" || review.interviewRole === "디자인" ? review.interviewRole : "개발";
  const type: InterviewType =
    review.interviewStage === "인성 면접" || review.interviewStage === "임원 면접" ? "인성" : "직무";
  return { role, type };
}

/** 이 게시판에 글쓰기 버튼을 보여 줄지. 공지사항은 관리자만, 면접 후기는 가입을 마친 회원. */
export function canWritePost(board: Board, viewer: PostViewer): boolean {
  if (!viewer) return false;
  return board === "review" || viewer.isAdmin;
}

/** 이 글에 수정·삭제 버튼을 보여 줄지. 글쓴이 본인 또는 관리자. */
export function canManagePost(post: { authorId: string }, viewer: PostViewer): boolean {
  if (!viewer) return false;
  return viewer.isAdmin || post.authorId === viewer.userId;
}

/** 상단 고정 선택지를 보여 줄지. 관리자가 쓰는 공지사항만. */
export function canPinPost(board: Board, viewer: PostViewer): boolean {
  return board === "notice" && Boolean(viewer?.isAdmin);
}

// 커뮤니티 게시판: 벨리데이션과 권한 판단.
// 규칙은 supabase/migrations/20261221000100_posts.sql, 20261221000200_company_reviews.sql,
// 20261221000300_review_experience.sql의
// 제약 조건·RLS 정책과 같게 유지합니다. 화면에서 먼저 안내하고, 최종 판단은 DB가 합니다.

export const BOARDS = ["notice", "review"] as const;
export type Board = (typeof BOARDS)[number];

export const BOARD_LABELS: Record<Board, string> = {
  notice: "공지사항",
  review: "면접 후기",
};

export const POST_TITLE_MAX = 100;
export const POST_BODY_MAX = 5000;
export const COMPANY_NAME_MAX = 50;
/** 이보다 이전 달은 받지 않습니다 (DB와 같음). */
export const INTERVIEW_MONTH_MIN = "2000-01";

export const REVIEW_ROLES = ["개발", "PM", "디자인", "기타"] as const;
export type ReviewRole = (typeof REVIEW_ROLES)[number];

export const INTERVIEW_STAGES = ["1차 면접", "2차 면접", "최종 면접", "기술 면접", "인성 면접", "임원 면접", "기타"] as const;
export type InterviewStage = (typeof INTERVIEW_STAGES)[number];

export const INTERVIEW_RESULTS = ["합격", "불합격", "결과 대기"] as const;
export type InterviewResult = (typeof INTERVIEW_RESULTS)[number];

/** 면접 경험이 어땠는지 (분위기·면접관 태도 등). */
export const INTERVIEW_EXPERIENCES = ["긍정적", "보통", "부정적"] as const;
export type InterviewExperience = (typeof INTERVIEW_EXPERIENCES)[number];

export type PostInput = {
  board: Board;
  /** 공지사항 제목. 면접 후기는 회사·면접 단계로 제목을 자동으로 만듭니다. */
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
  interviewExperience?: InterviewExperience | null;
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
  | "interviewExperience";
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
export const isInterviewExperience = (value: unknown): value is InterviewExperience =>
  includes(INTERVIEW_EXPERIENCES, value);

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** 입력값을 확인해 칸별 안내 문구를 돌려줍니다. 문제가 없으면 빈 객체. now는 테스트용. */
export function validatePost(input: PostInput, now: Date = new Date()): PostErrors {
  const errors: PostErrors = {};
  const title = input.title.trim();
  const body = input.body.trim();

  if (!isBoard(input.board)) errors.board = "게시판을 골라 주세요.";

  if (input.board === "review") {
    // 후기 제목은 자동으로 만듭니다.
  } else if (!title) errors.title = "제목을 입력해 주세요.";
  else if (title.length > POST_TITLE_MAX) errors.title = `제목은 ${POST_TITLE_MAX}자까지 쓸 수 있어요.`;

  if (!body) errors.body = input.board === "review" ? "후기를 입력해 주세요." : "내용을 입력해 주세요.";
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

  if (input.interviewExperience != null && !isInterviewExperience(input.interviewExperience)) {
    errors.interviewExperience = "면접 경험을 다시 골라 주세요.";
  }

  return errors;
}

export function hasPostErrors(errors: PostErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** 면접 후기 제목. 예: "카카오 1차 면접 후기", 단계가 없으면 "카카오 면접 후기". */
export function reviewTitle(companyName: string, stage: InterviewStage | null | undefined): string {
  const company = companyName.trim();
  return stage && stage !== "기타" ? `${company} ${stage} 후기` : `${company} 면접 후기`;
}

/** DB에 보낼 값. 앞뒤 공백을 지우고, 게시판에 맞지 않는 값은 비웁니다. */
export function toPostRow(input: PostInput) {
  const isReview = input.board === "review";
  return {
    board: input.board,
    title: isReview ? reviewTitle(input.companyName ?? "", input.interviewStage) : input.title.trim(),
    body: input.body.trim(),
    is_pinned: input.board === "notice" ? Boolean(input.isPinned) : false,
    company_name: isReview ? (input.companyName ?? "").trim() || null : null,
    interview_role: isReview ? input.interviewRole ?? null : null,
    interview_month: isReview && input.interviewMonth ? `${input.interviewMonth}-01` : null,
    interview_stage: isReview ? input.interviewStage ?? null : null,
    interview_result: isReview ? input.interviewResult ?? null : null,
    difficulty: isReview ? input.difficulty ?? null : null,
    interview_experience: isReview ? input.interviewExperience ?? null : null,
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

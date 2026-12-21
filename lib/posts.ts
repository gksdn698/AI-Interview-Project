// 커뮤니티 게시판: 벨리데이션과 권한 판단.
// 규칙은 supabase/migrations/20261221000100_posts.sql의 제약 조건·RLS 정책과 같게 유지합니다.
// 여기서는 화면에 바로 안내하기 위해 같은 규칙을 먼저 확인하고, 최종 판단은 DB가 합니다.

import { isInterviewRole, isInterviewType, type InterviewRole, type InterviewType } from "./interview-options.ts";

export const BOARDS = ["notice", "review"] as const;
export type Board = (typeof BOARDS)[number];

export const BOARD_LABELS: Record<Board, string> = {
  notice: "공지사항",
  review: "면접 후기",
};

export const POST_TITLE_MAX = 100;
export const POST_BODY_MAX = 5000;

export type PostInput = {
  board: Board;
  title: string;
  body: string;
  interviewRole?: InterviewRole | null;
  interviewType?: InterviewType | null;
  isPinned?: boolean;
};

export type PostField = "board" | "title" | "body" | "interviewRole" | "interviewType" | "isPinned";
export type PostErrors = Partial<Record<PostField, string>>;

/** 글을 보는 사람. 로그인하지 않았거나 가입을 마치지 않았으면 null. */
export type PostViewer = { userId: string; isAdmin: boolean } | null;

export function isBoard(value: unknown): value is Board {
  return typeof value === "string" && (BOARDS as readonly string[]).includes(value);
}

/** 입력값을 확인해 칸별 안내 문구를 돌려줍니다. 문제가 없으면 빈 객체. */
export function validatePost(input: PostInput): PostErrors {
  const errors: PostErrors = {};
  const title = input.title.trim();
  const body = input.body.trim();

  if (!isBoard(input.board)) errors.board = "게시판을 골라 주세요.";

  if (!title) errors.title = "제목을 입력해 주세요.";
  else if (title.length > POST_TITLE_MAX) errors.title = `제목은 ${POST_TITLE_MAX}자까지 쓸 수 있어요.`;

  if (!body) errors.body = "내용을 입력해 주세요.";
  else if (body.length > POST_BODY_MAX) errors.body = `내용은 ${POST_BODY_MAX.toLocaleString("ko-KR")}자까지 쓸 수 있어요.`;

  if (input.board === "review") {
    if (input.interviewRole != null && !isInterviewRole(input.interviewRole)) {
      errors.interviewRole = "직무를 다시 골라 주세요.";
    }
    if (input.interviewType != null && !isInterviewType(input.interviewType)) {
      errors.interviewType = "면접 유형을 다시 골라 주세요.";
    }
  } else {
    if (input.interviewRole != null) errors.interviewRole = "직무는 면접 후기에만 붙일 수 있어요.";
    if (input.interviewType != null) errors.interviewType = "면접 유형은 면접 후기에만 붙일 수 있어요.";
  }

  if (input.isPinned && input.board !== "notice") errors.isPinned = "상단 고정은 공지사항에만 쓸 수 있어요.";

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
    interview_role: isReview ? input.interviewRole ?? null : null,
    interview_type: isReview ? input.interviewType ?? null : null,
    is_pinned: input.board === "notice" ? Boolean(input.isPinned) : false,
  };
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

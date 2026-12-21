// 커뮤니티 게시판 DB 읽기·쓰기 (브라우저 전용).
// 권한은 DB의 RLS 정책이 최종 판단합니다. 규칙과 벨리데이션은 lib/posts.ts에 있습니다.

import { getSupabase } from "@/lib/supabase";
import {
  hasPostErrors,
  isBoard,
  isInterviewExperience,
  isInterviewResult,
  isInterviewStage,
  isReviewRole,
  toPostRow,
  validatePost,
  type Board,
  type InterviewExperience,
  type InterviewResult,
  type InterviewStage,
  type PostInput,
  type ReviewRole,
} from "@/lib/posts";

export const POSTS_PAGE_SIZE = 20;

export type Post = {
  id: string;
  board: Board;
  authorId: string;
  authorNickname: string;
  title: string;
  body: string;
  isPinned: boolean;
  // 면접 후기
  companyName: string | null;
  interviewRole: ReviewRole | null;
  /** "YYYY-MM-01" */
  interviewMonth: string | null;
  interviewStage: InterviewStage | null;
  interviewResult: InterviewResult | null;
  difficulty: number | null;
  interviewExperience: InterviewExperience | null;
  createdAt: string;
  updatedAt: string;
};

const POST_COLUMNS =
  "id, board, author_id, author_nickname, title, body, is_pinned, created_at, updated_at, company_name, interview_role, interview_month, interview_stage, interview_result, difficulty, interview_experience";

function parsePost(row: unknown): Post | null {
  if (typeof row !== "object" || row === null) return null;
  const r = row as Record<string, unknown>;
  if (
    typeof r.id !== "string" ||
    !isBoard(r.board) ||
    typeof r.author_id !== "string" ||
    typeof r.author_nickname !== "string" ||
    typeof r.title !== "string" ||
    typeof r.body !== "string" ||
    typeof r.created_at !== "string" ||
    typeof r.updated_at !== "string"
  ) {
    return null;
  }
  return {
    id: r.id,
    board: r.board,
    authorId: r.author_id,
    authorNickname: r.author_nickname,
    title: r.title,
    body: r.body,
    isPinned: r.is_pinned === true,
    companyName: typeof r.company_name === "string" ? r.company_name : null,
    interviewRole: isReviewRole(r.interview_role) ? r.interview_role : null,
    interviewMonth: typeof r.interview_month === "string" ? r.interview_month : null,
    interviewStage: isInterviewStage(r.interview_stage) ? r.interview_stage : null,
    interviewResult: isInterviewResult(r.interview_result) ? r.interview_result : null,
    difficulty: typeof r.difficulty === "number" ? r.difficulty : null,
    interviewExperience: isInterviewExperience(r.interview_experience) ? r.interview_experience : null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function requireSupabase() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("게시판을 지금 쓸 수 없어요.");
  return supabase;
}

/** DB 오류를 화면에 보여 줄 문장으로 바꿉니다. */
function toUserError(error: { code?: string; message?: string }): Error {
  if (error.code === "42501") return new Error("이 글을 쓰거나 바꿀 권한이 없어요.");
  if (error.code === "23514") return new Error("입력한 내용이 규칙에 맞지 않아요. 제목과 내용을 다시 확인해 주세요.");
  return new Error("게시판 서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
}

/** 게시판 목록. 고정 글이 먼저, 그다음 최신순. page는 0부터. */
export async function listPosts(board: Board, page = 0): Promise<{ posts: Post[]; hasMore: boolean }> {
  const supabase = requireSupabase();
  const from = page * POSTS_PAGE_SIZE;
  const { data, error } = await supabase
    .from("posts")
    .select(POST_COLUMNS)
    .eq("board", board)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, from + POSTS_PAGE_SIZE); // 하나 더 받아서 다음 쪽이 있는지 확인
  if (error) throw toUserError(error);
  const posts = (data ?? []).flatMap((row) => {
    const post = parsePost(row);
    return post ? [post] : [];
  });
  return { posts: posts.slice(0, POSTS_PAGE_SIZE), hasMore: posts.length > POSTS_PAGE_SIZE };
}

export async function getPost(id: string): Promise<Post | null> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from("posts").select(POST_COLUMNS).eq("id", id).maybeSingle();
  if (error) {
    // 잘못된 id 형식(uuid 아님)은 "없는 글"로 봅니다.
    if (error.code === "22P02") return null;
    throw toUserError(error);
  }
  return data ? parsePost(data) : null;
}

function assertValid(input: PostInput) {
  const errors = validatePost(input);
  if (hasPostErrors(errors)) throw new Error(Object.values(errors)[0]);
}

export async function createPost(input: PostInput): Promise<string> {
  assertValid(input);
  const supabase = requireSupabase();
  const { data, error } = await supabase.from("posts").insert(toPostRow(input)).select("id").single();
  if (error) throw toUserError(error);
  if (!data || typeof data.id !== "string") throw new Error("저장한 글을 확인하지 못했어요.");
  return data.id;
}

export async function updatePost(id: string, input: PostInput): Promise<void> {
  assertValid(input);
  const supabase = requireSupabase();
  // board는 바꿀 수 없어서 보내지 않습니다.
  const { board: _board, ...changes } = toPostRow(input);
  void _board;
  const { data, error } = await supabase.from("posts").update(changes).eq("id", id).select("id");
  if (error) throw toUserError(error);
  // RLS에 막히면 오류 없이 0행이 바뀝니다.
  if (!data || data.length === 0) throw new Error("이 글을 고칠 권한이 없거나 이미 지워진 글이에요.");
}

export async function deletePost(id: string): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from("posts").delete().eq("id", id).select("id");
  if (error) throw toUserError(error);
  if (!data || data.length === 0) throw new Error("이 글을 지울 권한이 없거나 이미 지워진 글이에요.");
}

export function formatPostDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

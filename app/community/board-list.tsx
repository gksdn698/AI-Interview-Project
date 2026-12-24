"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminBar, useCommunityViewer } from "@/app/community/community-shell";
import { formatPostDate, listPosts, type Post } from "@/lib/community";
import {
  BOARD_LABELS,
  BOARDS,
  canWritePost,
  displayAuthor,
  formatInterviewMonth,
  isBoard,
  type Board,
  type InterviewExperience,
  type InterviewResult,
} from "@/lib/posts";
import { toUserMessage } from "@/lib/user-error";
import { errorCodeOf, sendLog } from "@/lib/logger";

const BOARD_DESCRIPTIONS: Record<Board, string> = {
  notice: "take2 소식과 업데이트를 알려드려요.",
  review: "회사별 실제 면접 후기예요. 분위기와 난이도, 어떤 질문이 나왔는지 미리 알아보세요.",
};

type ListState = { board: Board; posts: Post[]; page: number; hasMore: boolean };

export default function BoardList() {
  const searchParams = useSearchParams();
  const requested = searchParams.get("board");
  const board: Board = isBoard(requested) ? requested : "notice";
  const { account, viewer } = useCommunityViewer();

  const [list, setList] = useState<ListState | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<{ board: Board; message: string } | null>(null);

  useEffect(() => {
    let alive = true;
    listPosts(board, 0)
      .then(({ posts, hasMore }) => {
        if (!alive) return;
        setList({ board, posts, page: 0, hasMore });
        setError(null);
      })
      .catch((e: unknown) => {
        sendLog({ event: "data_load", level: "error", errorCode: errorCodeOf(e) });
        if (alive) setError({ board, message: toUserMessage(e, "글 목록을 불러오지 못했어요.") });
      });
    return () => {
      alive = false;
    };
  }, [board]);

  async function loadMore() {
    if (!list || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await listPosts(board, list.page + 1);
      setList({ board, posts: [...list.posts, ...next.posts], page: list.page + 1, hasMore: next.hasMore });
    } catch (e) {
      sendLog({ event: "data_load", level: "error", errorCode: errorCodeOf(e) });
      setError({ board, message: toUserMessage(e, "글 목록을 더 불러오지 못했어요.") });
    } finally {
      setLoadingMore(false);
    }
  }

  const visible = list?.board === board ? list : null;
  const visibleError = error?.board === board ? error.message : null;
  const canWrite = canWritePost(board, viewer);

  return (
    <>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">Community</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">커뮤니티</h1>
        </div>
        {canWrite ? (
          <Link
            href={`/community/write?board=${board}`}
            className="rounded-2xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600"
          >
            {board === "notice" ? "공지 쓰기" : "후기 쓰기"}
          </Link>
        ) : board === "review" && account.status === "signed-out" ? (
          <Link
            href="/signup"
            className="rounded-2xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900"
          >
            가입하고 후기 쓰기
          </Link>
        ) : board === "review" && account.status === "needs-onboarding" ? (
          <Link
            href="/onboarding?next=%2Fcommunity%3Fboard%3Dreview"
            className="rounded-2xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900"
          >
            가입 마무리하고 후기 쓰기
          </Link>
        ) : null}
      </div>

      {viewer?.isAdmin && (
        <AdminBar>공지 작성과 상단 고정, 모든 글의 수정·삭제를 할 수 있어요.</AdminBar>
      )}

      <div role="tablist" aria-label="게시판" className="mt-6 flex gap-2">
        {BOARDS.map((b) => (
          <Link
            key={b}
            role="tab"
            aria-selected={b === board}
            href={`/community?board=${b}`}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              b === board
                ? "bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "border border-stone-300 bg-white text-slate-600 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            }`}
          >
            {BOARD_LABELS[b]}
          </Link>
        ))}
      </div>
      <p className="mt-3 text-sm text-zinc-500">{BOARD_DESCRIPTIONS[board]}</p>

      <section className="mt-4 overflow-hidden rounded-[2rem] border border-stone-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {visibleError ? (
          <p role="alert" className="p-8 text-center text-sm text-red-600">
            {visibleError}
          </p>
        ) : !visible ? (
          <p className="p-8 text-center text-sm text-zinc-500">불러오는 중…</p>
        ) : visible.posts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-semibold">아직 글이 없어요.</p>
            <p className="mt-1 text-sm text-zinc-500">
              {board === "review" ? "최근에 본 면접이 있다면 첫 후기를 남겨 주세요." : "새 소식이 생기면 여기에 올라와요."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-stone-200 dark:divide-zinc-800">
            {visible.posts.map((post) => (
              <li key={post.id}>
                <Link
                  href={`/community/post?id=${post.id}`}
                  className={`block px-5 py-4 hover:bg-stone-50 dark:hover:bg-zinc-800 sm:px-6 ${post.isPinned ? "bg-orange-50/60 dark:bg-orange-950/30" : ""}`}
                >
                  {post.board === "review" ? (
                    <>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-base font-bold">{post.companyName}</span>
                        <span className="text-sm text-zinc-500">
                          {[post.interviewRole, formatInterviewMonth(post.interviewMonth), post.interviewStage]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {post.interviewResult && <ResultBadge result={post.interviewResult} />}
                        {post.interviewExperience && <ExperienceBadge experience={post.interviewExperience} />}
                        {post.difficulty && <Difficulty value={post.difficulty} />}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-sm text-slate-700 dark:text-zinc-300">{post.body}</p>
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {post.isPinned && (
                        <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-bold text-white">고정</span>
                      )}
                      <span className="font-semibold">{post.title}</span>
                    </div>
                  )}
                  <p className="mt-1.5 text-xs text-zinc-500">
                    <AuthorName post={post} /> · {formatPostDate(post.createdAt)}
                    {viewer && post.authorId === viewer.userId && (
                      <span className="ml-2 font-semibold text-orange-700 dark:text-orange-300">내 글</span>
                    )}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {visible?.hasMore && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="rounded-2xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold hover:bg-stone-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900"
          >
            {loadingMore ? "불러오는 중…" : "더 보기"}
          </button>
        </div>
      )}
    </>
  );
}

/** 작성자 이름. 공지사항은 "관리자" 배지로 보여 줍니다. */
export function AuthorName({ post }: { post: Pick<Post, "board" | "authorNickname"> }) {
  const name = displayAuthor(post);
  if (post.board !== "notice") return <>{name}</>;
  return (
    <span className="rounded-full bg-[#1f2d3d] px-2 py-0.5 text-[11px] font-bold text-orange-200">{name}</span>
  );
}

const RESULT_STYLES: Record<InterviewResult, string> = {
  합격: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  불합격: "bg-stone-100 text-stone-600 dark:bg-zinc-800 dark:text-zinc-300",
  "결과 대기": "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
};

export function ResultBadge({ result }: { result: InterviewResult }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${RESULT_STYLES[result]}`}>{result}</span>;
}

const EXPERIENCE_STYLES: Record<InterviewExperience, string> = {
  긍정적: "bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  보통: "bg-stone-100 text-stone-600 dark:bg-zinc-800 dark:text-zinc-300",
  부정적: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
};

/** 면접 경험(긍정적/보통/부정적) 배지. */
export function ExperienceBadge({ experience }: { experience: InterviewExperience }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${EXPERIENCE_STYLES[experience]}`}>
      경험 {experience}
    </span>
  );
}

/** 난이도 1~5를 별로 보여 줍니다. */
export function Difficulty({ value }: { value: number }) {
  return (
    <span className="text-xs text-zinc-500" aria-label={`난이도 5점 중 ${value}점`}>
      난이도 <span className="tracking-tight text-orange-500">{"★".repeat(value)}</span>
      <span className="tracking-tight text-stone-300 dark:text-zinc-600">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:bg-zinc-800 dark:text-zinc-300">
      {children}
    </span>
  );
}

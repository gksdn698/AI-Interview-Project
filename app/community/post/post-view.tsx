"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthorName, Chip, Difficulty, ResultBadge } from "@/app/community/board-list";
import { CenterMessage, useCommunityViewer } from "@/app/community/community-shell";
import { deletePost, formatPostDate, getPost, type Post } from "@/lib/community";
import { BOARD_LABELS, canManagePost, formatInterviewMonth } from "@/lib/posts";
import { startCustomPractice } from "@/lib/custom-practice";

type LoadState =
  | { id: string; status: "ready"; post: Post }
  | { id: string; status: "missing" }
  | { id: string; status: "error"; message: string };

export default function PostView() {
  const id = useSearchParams().get("id") ?? "";
  if (!id) return <Missing />;
  // Next.js가 화면 상태를 보관해 두었다가 다시 보여 주므로, 글이 바뀌면 key로 상태(삭제 확인 등)를 새로 시작합니다.
  return <PostDetail key={id} id={id} />;
}

function PostDetail({ id }: { id: string }) {
  const router = useRouter();
  const { viewer } = useCommunityViewer();
  const [state, setState] = useState<LoadState | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [practiceError, setPracticeError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getPost(id)
      .then((post) => {
        if (alive) setState(post ? { id, status: "ready", post } : { id, status: "missing" });
      })
      .catch((e: unknown) => {
        if (alive) setState({ id, status: "error", message: e instanceof Error ? e.message : "글을 불러오지 못했어요." });
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const current = state?.id === id ? state : null;
  if (!current) return <CenterMessage title="불러오는 중…" />;
  if (current.status === "missing") return <Missing />;
  if (current.status === "error") return <CenterMessage title={current.message} />;

  const { post } = current;
  const canManage = canManagePost(post, viewer);
  const managingAsAdmin = canManage && viewer?.isAdmin && post.authorId !== viewer.userId;
  const edited = post.updatedAt !== post.createdAt;

  function practice(questions: string[]) {
    setPracticeError(null);
    try {
      router.push(startCustomPractice(post, questions));
    } catch (e) {
      setPracticeError(e instanceof Error ? e.message : "연습을 시작하지 못했어요.");
    }
  }

  async function remove() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deletePost(post.id);
      // 보관된 화면이 다시 보일 때 "지우는 중"이 남지 않도록 바로 되돌립니다.
      setDeleting(false);
      setConfirming(false);
      router.replace(`/community?board=${post.board}`);
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "글을 지우지 못했어요.");
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <>
      <Link
        href={`/community?board=${post.board}`}
        className="mt-8 inline-block text-sm font-semibold text-orange-700 hover:underline dark:text-orange-300"
      >
        ← {BOARD_LABELS[post.board]} 목록
      </Link>

      <article className="mt-3 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          {post.isPinned && <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-bold text-white">고정</span>}
          <Chip>{BOARD_LABELS[post.board]}</Chip>
        </div>
        {post.board === "review" && (
          <p className="mt-3 text-sm font-bold text-orange-700 dark:text-orange-300">{post.companyName} 면접 후기</p>
        )}
        <h1 className="mt-1 text-2xl font-bold leading-snug tracking-tight">{post.title}</h1>
        <p className="mt-2 text-sm text-zinc-500">
          <AuthorName post={post} /> · {formatPostDate(post.createdAt)}
          {edited && " · 수정됨"}
        </p>

        {post.board === "review" && (
          <dl className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-stone-50 p-4 text-sm dark:bg-zinc-800 sm:grid-cols-3">
            <Info label="회사">{post.companyName}</Info>
            <Info label="직무">{post.interviewRole}</Info>
            <Info label="면접 시기">{formatInterviewMonth(post.interviewMonth)}</Info>
            <Info label="면접 단계">{post.interviewStage}</Info>
            <Info label="결과">{post.interviewResult && <ResultBadge result={post.interviewResult} />}</Info>
            <Info label="난이도">{post.difficulty && <Difficulty value={post.difficulty} />}</Info>
          </dl>
        )}

        <div className="mt-6 border-t border-stone-200 pt-6 text-[15px] leading-7 whitespace-pre-wrap break-words dark:border-zinc-800">
          {post.body}
        </div>

        {post.questions.length > 0 && (
          <section className="mt-8 rounded-2xl border border-orange-200 bg-orange-50/60 p-5 dark:border-orange-900 dark:bg-orange-950/40">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold">받은 질문 {post.questions.length}개</h2>
              {post.questions.length > 1 && (
                <button
                  type="button"
                  onClick={() => practice(post.questions)}
                  className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
                >
                  {post.questions.length}개 모두 연습하기
                </button>
              )}
            </div>
            <ol className="mt-4 space-y-2">
              {post.questions.map((question, index) => (
                <li
                  key={index}
                  className="flex flex-col gap-2 rounded-xl bg-white p-3 dark:bg-zinc-900 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="text-sm leading-6">
                    <span className="mr-2 font-bold text-orange-600">Q{index + 1}</span>
                    {question}
                  </p>
                  <button
                    type="button"
                    onClick={() => practice([question])}
                    className="shrink-0 rounded-lg border border-orange-300 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-50 dark:border-orange-800 dark:text-orange-300 dark:hover:bg-orange-950"
                  >
                    이 질문으로 연습하기
                  </button>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-zinc-500">
              연습은 take2 면접 화면에서 진행돼요. 직무와 면접 단계에 맞춰 면접 유형을 정해요.
            </p>
            {practiceError && (
              <p role="alert" className="mt-2 text-sm text-red-600">
                {practiceError}
              </p>
            )}
          </section>
        )}

        {canManage && (
          <div className="mt-8 border-t border-stone-200 pt-5 dark:border-zinc-800">
            {managingAsAdmin && (
              <p className="mb-3 text-xs font-semibold text-slate-500">
                <span className="mr-1.5 rounded-full bg-[#1f2d3d] px-2 py-0.5 text-[11px] text-orange-200">관리자</span>
                다른 회원의 글이에요. 관리자 권한으로 수정·삭제할 수 있어요.
              </p>
            )}
            {confirming ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-red-700 dark:text-red-300">정말 지울까요? 되돌릴 수 없어요.</span>
                <button
                  type="button"
                  onClick={remove}
                  disabled={deleting}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? "지우는 중…" : "지우기"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={deleting}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold dark:border-zinc-700"
                >
                  취소
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  href={`/community/write?id=${post.id}`}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold hover:bg-stone-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  수정
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                >
                  삭제
                </button>
              </div>
            )}
            {deleteError && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {deleteError}
              </p>
            )}
          </div>
        )}
      </article>
    </>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="mt-0.5 font-semibold">{children || <span className="font-normal text-zinc-400">-</span>}</dd>
    </div>
  );
}

function Missing() {
  return (
    <CenterMessage title="글을 찾을 수 없어요.">
      <p>지워졌거나 주소가 잘못됐어요.</p>
      <Link href="/community" className="mt-4 inline-block font-semibold text-orange-700 underline underline-offset-4">
        커뮤니티로 돌아가기
      </Link>
    </CenterMessage>
  );
}

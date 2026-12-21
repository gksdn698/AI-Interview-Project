"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminBar, CenterMessage, useCommunityViewer } from "@/app/community/community-shell";
import { createPost, getPost, updatePost, type Post } from "@/lib/community";
import { interviewTypes, roles, type InterviewRole, type InterviewType } from "@/lib/interview-options";
import {
  BOARD_LABELS,
  canManagePost,
  canPinPost,
  canWritePost,
  hasPostErrors,
  isBoard,
  POST_BODY_MAX,
  POST_TITLE_MAX,
  validatePost,
  type Board,
  type PostInput,
  type PostViewer,
} from "@/lib/posts";

type EditLoad = { id: string; post: Post | null; error?: string };

export default function PostEditor() {
  const params = useSearchParams();
  const editId = params.get("id");
  const requestedBoard = params.get("board");
  const { account, viewer, loading } = useCommunityViewer();
  const [editLoad, setEditLoad] = useState<EditLoad | null>(null);

  useEffect(() => {
    if (!editId) return;
    let alive = true;
    getPost(editId)
      .then((post) => alive && setEditLoad({ id: editId, post }))
      .catch((e: unknown) =>
        alive && setEditLoad({ id: editId, post: null, error: e instanceof Error ? e.message : "글을 불러오지 못했어요." }),
      );
    return () => {
      alive = false;
    };
  }, [editId]);

  if (loading) return <CenterMessage title="확인하는 중…" />;

  // 수정
  if (editId) {
    const load = editLoad?.id === editId ? editLoad : null;
    if (!load) return <CenterMessage title="불러오는 중…" />;
    if (load.error) return <CenterMessage title={load.error} />;
    if (!load.post) return <CenterMessage title="글을 찾을 수 없어요." />;
    if (!canManagePost(load.post, viewer)) {
      return <CenterMessage title="이 글을 고칠 권한이 없어요.">글쓴이 본인이나 관리자만 고칠 수 있어요.</CenterMessage>;
    }
    return <PostForm key={load.post.id} viewer={viewer} existing={load.post} />;
  }

  // 새 글
  const board: Board = isBoard(requestedBoard) ? requestedBoard : "review";
  if (!canWritePost(board, viewer)) {
    if (account.status === "signed-out" || account.status === "disabled") {
      return (
        <CenterMessage title="회원만 글을 쓸 수 있어요.">
          <Link href="/signup" className="inline-block rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">
            회원가입하기
          </Link>
        </CenterMessage>
      );
    }
    if (account.status === "needs-onboarding") {
      return (
        <CenterMessage title="가입을 마무리하면 글을 쓸 수 있어요.">
          <Link href="/onboarding" className="inline-block rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">
            가입 마무리하기
          </Link>
        </CenterMessage>
      );
    }
    return <CenterMessage title={`${BOARD_LABELS[board]}는 관리자만 쓸 수 있어요.`}>면접 후기 게시판에 글을 남겨 주세요.</CenterMessage>;
  }
  return <PostForm key={`new-${board}`} viewer={viewer} board={board} />;
}

function PostForm({ viewer, existing, board: newBoard }: { viewer: PostViewer; existing?: Post; board?: Board }) {
  const router = useRouter();
  const board: Board = existing?.board ?? newBoard ?? "review";
  const [title, setTitle] = useState(existing?.title ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [interviewRole, setInterviewRole] = useState<InterviewRole | "">(existing?.interviewRole ?? "");
  const [interviewType, setInterviewType] = useState<InterviewType | "">(existing?.interviewType ?? "");
  const [isPinned, setIsPinned] = useState(existing?.isPinned ?? false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const input: PostInput = {
    board,
    title,
    body,
    interviewRole: interviewRole || null,
    interviewType: interviewType || null,
    isPinned,
  };
  const errors = validatePost(input);
  // 처음부터 빨간 안내를 띄우지 않고, 한 번 저장을 눌렀거나 길이를 넘었을 때만 보여 줍니다.
  const show = (field: keyof typeof errors) =>
    errors[field] && (submitted || (field === "title" && title.trim().length > POST_TITLE_MAX) || (field === "body" && body.trim().length > POST_BODY_MAX))
      ? errors[field]
      : null;
  const pinnable = canPinPost(board, viewer);
  const editingOthersAsAdmin = Boolean(existing && viewer?.isAdmin && existing.authorId !== viewer.userId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setSaveError(null);
    if (hasPostErrors(errors) || saving) return;
    setSaving(true);
    try {
      if (existing) await updatePost(existing.id, input);
      else await createPost(input);
      // Next.js가 이 화면 상태를 보관하므로, 다시 들어왔을 때 "저장하는 중"이나 이전 입력이 남지 않게 비웁니다.
      setSaving(false);
      setSubmitted(false);
      if (!existing) {
        setTitle("");
        setBody("");
        setInterviewRole("");
        setInterviewType("");
        setIsPinned(false);
      }
      // 올리거나 고친 뒤에는 그 게시판 목록(공지사항 / 면접 후기)으로 돌아갑니다.
      router.replace(`/community?board=${board}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      setSaving(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-2xl border bg-white px-4 py-3 text-[15px] outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:bg-zinc-900 dark:focus:ring-orange-950";
  const borderFor = (field: keyof typeof errors) =>
    show(field) ? "border-red-400" : "border-stone-300 dark:border-zinc-700";

  return (
    <>
      <div className="mt-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">{BOARD_LABELS[board]}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{existing ? "글 고치기" : board === "notice" ? "공지 쓰기" : "후기 쓰기"}</h1>
      </div>

      {viewer?.isAdmin && (
        <AdminBar>
          {editingOthersAsAdmin
            ? `${existing?.authorNickname}님의 글을 관리자 권한으로 고치고 있어요.`
            : board === "notice"
              ? "공지사항은 관리자만 쓸 수 있어요. 중요한 공지는 상단에 고정할 수 있어요."
              : "관리자 계정으로 후기를 쓰고 있어요."}
        </AdminBar>
      )}

      <form
        onSubmit={submit}
        noValidate
        className="mt-5 space-y-5 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8"
      >
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="post-title" className="text-sm font-semibold">
              제목
            </label>
            <Counter value={title.trim().length} max={POST_TITLE_MAX} />
          </div>
          <input
            id="post-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={POST_TITLE_MAX + 20}
            placeholder={board === "notice" ? "예: 압박 면접 모드가 업데이트됐어요" : "예: 개발 직무 1차 면접 후기"}
            aria-invalid={Boolean(show("title"))}
            aria-describedby="post-title-error"
            className={`${inputClass} ${borderFor("title")}`}
          />
          <FieldError id="post-title-error" message={show("title")} />
        </div>

        {board === "review" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-role" className="text-sm font-semibold">
                직무 <span className="font-normal text-zinc-500">(선택)</span>
              </label>
              <select
                id="post-role"
                value={interviewRole}
                onChange={(e) => setInterviewRole(e.target.value as InterviewRole | "")}
                className={`${inputClass} ${borderFor("interviewRole")}`}
              >
                <option value="">선택 안 함</option>
                {roles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              <FieldError message={show("interviewRole")} />
            </div>
            <div>
              <label htmlFor="post-type" className="text-sm font-semibold">
                면접 유형 <span className="font-normal text-zinc-500">(선택)</span>
              </label>
              <select
                id="post-type"
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value as InterviewType | "")}
                className={`${inputClass} ${borderFor("interviewType")}`}
              >
                <option value="">선택 안 함</option>
                {interviewTypes.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              <FieldError message={show("interviewType")} />
            </div>
          </div>
        )}

        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="post-body" className="text-sm font-semibold">
              내용
            </label>
            <Counter value={body.trim().length} max={POST_BODY_MAX} />
          </div>
          <textarea
            id="post-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={12}
            placeholder={
              board === "notice"
                ? "회원에게 알릴 내용을 적어 주세요."
                : "어떤 질문을 받았는지, 분위기는 어땠는지, 준비하며 도움이 된 점을 나눠 주세요."
            }
            aria-invalid={Boolean(show("body"))}
            aria-describedby="post-body-error"
            className={`${inputClass} ${borderFor("body")} resize-y leading-7`}
          />
          <FieldError id="post-body-error" message={show("body")} />
        </div>

        {pinnable && (
          <label className="flex items-center gap-3 rounded-2xl bg-orange-50 px-4 py-3 text-sm dark:bg-orange-950">
            <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} className="h-4 w-4 accent-orange-500" />
            <span>
              <span className="font-semibold">목록 맨 위에 고정</span>
              <span className="ml-2 text-zinc-500">관리자 전용</span>
            </span>
          </label>
        )}

        <p className="rounded-2xl bg-stone-50 px-4 py-3 text-xs leading-5 text-zinc-500 dark:bg-zinc-800">
          작성한 글과 닉네임은 로그인하지 않은 사람도 볼 수 있어요. 실명, 연락처, 회사 내부 정보처럼 알려지면 곤란한 내용은 쓰지 마세요.
        </p>

        {saveError && (
          <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {saveError}
          </p>
        )}
        {submitted && hasPostErrors(errors) && !saveError && (
          <p role="alert" className="text-sm text-red-600">
            빨간색으로 표시된 칸을 확인해 주세요.
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link
            href={existing ? `/community/post?id=${existing.id}` : `/community?board=${board}`}
            className="rounded-2xl border border-stone-300 px-6 py-3 text-center font-semibold hover:bg-stone-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            취소
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-orange-500 px-6 py-3 font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
          >
            {saving ? "저장하는 중…" : existing ? "고친 내용 저장" : "올리기"}
          </button>
        </div>
      </form>
    </>
  );
}

function Counter({ value, max }: { value: number; max: number }) {
  return (
    <span className={`text-xs tabular-nums ${value > max ? "font-semibold text-red-600" : "text-zinc-400"}`}>
      {value.toLocaleString("ko-KR")} / {max.toLocaleString("ko-KR")}
    </span>
  );
}

function FieldError({ id, message }: { id?: string; message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-red-600">
      {message}
    </p>
  );
}

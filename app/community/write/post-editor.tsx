"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminBar, CenterMessage, useCommunityViewer } from "@/app/community/community-shell";
import { createPost, getPost, updatePost, type Post } from "@/lib/community";
import {
  BOARD_LABELS,
  canManagePost,
  canPinPost,
  canWritePost,
  COMPANY_NAME_MAX,
  hasPostErrors,
  INTERVIEW_MONTH_MIN,
  INTERVIEW_RESULTS,
  INTERVIEW_STAGES,
  isBoard,
  POST_BODY_MAX,
  POST_TITLE_MAX,
  REVIEW_QUESTION_MAX,
  REVIEW_QUESTIONS_MAX,
  REVIEW_ROLES,
  validatePost,
  type Board,
  type InterviewResult,
  type InterviewStage,
  type PostField,
  type PostInput,
  type PostViewer,
  type ReviewRole,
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

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function PostForm({ viewer, existing, board: newBoard }: { viewer: PostViewer; existing?: Post; board?: Board }) {
  const router = useRouter();
  const board: Board = existing?.board ?? newBoard ?? "review";
  const isReview = board === "review";
  const [title, setTitle] = useState(existing?.title ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [isPinned, setIsPinned] = useState(existing?.isPinned ?? false);
  const [companyName, setCompanyName] = useState(existing?.companyName ?? "");
  const [interviewRole, setInterviewRole] = useState<ReviewRole | "">(existing?.interviewRole ?? "");
  const [interviewMonth, setInterviewMonth] = useState(existing?.interviewMonth?.slice(0, 7) ?? "");
  const [interviewStage, setInterviewStage] = useState<InterviewStage | "">(existing?.interviewStage ?? "");
  const [interviewResult, setInterviewResult] = useState<InterviewResult | "">(existing?.interviewResult ?? "");
  const [difficulty, setDifficulty] = useState<number | null>(existing?.difficulty ?? null);
  const [questions, setQuestions] = useState<string[]>(existing?.questions.length ? existing.questions : [""]);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const input: PostInput = {
    board,
    title,
    body,
    isPinned,
    companyName,
    interviewRole: interviewRole || null,
    interviewMonth,
    interviewStage: interviewStage || null,
    interviewResult: interviewResult || null,
    difficulty,
    questions,
  };
  const errors = validatePost(input);
  const overLimit: Partial<Record<PostField, boolean>> = {
    title: title.trim().length > POST_TITLE_MAX,
    body: body.trim().length > POST_BODY_MAX,
    companyName: companyName.trim().length > COMPANY_NAME_MAX,
    questions: questions.some((q) => q.trim().length > REVIEW_QUESTION_MAX),
  };
  // 처음부터 빨간 안내를 띄우지 않고, 한 번 저장을 눌렀거나 길이를 넘었을 때만 보여 줍니다.
  const show = (field: PostField) => (errors[field] && (submitted || overLimit[field]) ? errors[field] : null);
  const pinnable = canPinPost(board, viewer);
  const editingOthersAsAdmin = Boolean(existing && viewer?.isAdmin && existing.authorId !== viewer.userId);

  function resetForm() {
    setTitle("");
    setBody("");
    setIsPinned(false);
    setCompanyName("");
    setInterviewRole("");
    setInterviewMonth("");
    setInterviewStage("");
    setInterviewResult("");
    setDifficulty(null);
    setQuestions([""]);
  }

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
      if (!existing) resetForm();
      // 올리거나 고친 뒤에는 그 게시판 목록(공지사항 / 면접 후기)으로 돌아갑니다.
      router.replace(`/community?board=${board}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      setSaving(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-2xl border bg-white px-4 py-3 text-[15px] outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:bg-zinc-900 dark:focus:ring-orange-950";
  const borderFor = (field: PostField) => (show(field) ? "border-red-400" : "border-stone-300 dark:border-zinc-700");
  const pill = (active: boolean) =>
    `rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
      active
        ? "border-orange-500 bg-orange-500 text-white"
        : "border-stone-300 bg-white text-slate-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
    }`;

  return (
    <>
      <div className="mt-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">{BOARD_LABELS[board]}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          {existing ? "글 고치기" : board === "notice" ? "공지 쓰기" : "면접 후기 쓰기"}
        </h1>
        {isReview && !existing && (
          <p className="mt-2 text-sm text-zinc-500">실제로 본 회사 면접 경험을 나눠 주세요. 받은 질문은 다른 사람이 바로 연습할 수 있어요.</p>
        )}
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
        className="mt-5 space-y-6 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8"
      >
        {isReview && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="post-company" required>
                  회사
                </FieldLabel>
                <input
                  id="post-company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  maxLength={COMPANY_NAME_MAX + 10}
                  placeholder="예: 카카오"
                  aria-invalid={Boolean(show("companyName"))}
                  className={`${inputClass} ${borderFor("companyName")}`}
                />
                <FieldError message={show("companyName")} />
              </div>
              <div>
                <FieldLabel htmlFor="post-role" required>
                  지원 직무
                </FieldLabel>
                <select
                  id="post-role"
                  value={interviewRole}
                  onChange={(e) => setInterviewRole(e.target.value as ReviewRole | "")}
                  aria-invalid={Boolean(show("interviewRole"))}
                  className={`${inputClass} ${borderFor("interviewRole")}`}
                >
                  <option value="">골라 주세요</option>
                  {REVIEW_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r === "PM" ? "프로덕트 매니저 (PM)" : r}
                    </option>
                  ))}
                </select>
                <FieldError message={show("interviewRole")} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="post-month" required>
                  면접 본 달
                </FieldLabel>
                <input
                  id="post-month"
                  type="month"
                  value={interviewMonth}
                  onChange={(e) => setInterviewMonth(e.target.value)}
                  min={INTERVIEW_MONTH_MIN}
                  max={currentMonth()}
                  aria-invalid={Boolean(show("interviewMonth"))}
                  className={`${inputClass} ${borderFor("interviewMonth")}`}
                />
                <FieldError message={show("interviewMonth")} />
                <p className="mt-1.5 text-xs text-zinc-500">글쓴이가 특정되지 않도록 날짜는 받지 않아요.</p>
              </div>
              <div>
                <FieldLabel htmlFor="post-stage">면접 단계</FieldLabel>
                <select
                  id="post-stage"
                  value={interviewStage}
                  onChange={(e) => setInterviewStage(e.target.value as InterviewStage | "")}
                  className={`${inputClass} ${borderFor("interviewStage")}`}
                >
                  <option value="">선택 안 함</option>
                  {INTERVIEW_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <FieldError message={show("interviewStage")} />
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <fieldset>
                <legend className="text-sm font-semibold">
                  결과 <span className="font-normal text-zinc-500">(선택)</span>
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {INTERVIEW_RESULTS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={interviewResult === r}
                      onClick={() => setInterviewResult(interviewResult === r ? "" : r)}
                      className={pill(interviewResult === r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="text-sm font-semibold">
                  난이도 <span className="font-normal text-zinc-500">(선택, 1 쉬움 ~ 5 어려움)</span>
                </legend>
                <div className="mt-2 flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={difficulty === n}
                      aria-label={`난이도 ${n}`}
                      onClick={() => setDifficulty(difficulty === n ? null : n)}
                      className={`h-10 w-10 rounded-full border text-sm font-bold ${
                        difficulty !== null && n <= difficulty
                          ? "border-orange-500 bg-orange-500 text-white"
                          : "border-stone-300 bg-white text-slate-500 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          </>
        )}

        <div>
          <div className="flex items-baseline justify-between">
            <FieldLabel htmlFor="post-title" required={isReview}>
              {isReview ? "한 줄 요약" : "제목"}
            </FieldLabel>
            <Counter value={title.trim().length} max={POST_TITLE_MAX} />
          </div>
          <input
            id="post-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={POST_TITLE_MAX + 20}
            placeholder={board === "notice" ? "예: 압박 면접 모드가 업데이트됐어요" : "예: 실시간 코딩과 프로젝트 질문 위주였어요"}
            aria-invalid={Boolean(show("title"))}
            aria-describedby="post-title-error"
            className={`${inputClass} ${borderFor("title")}`}
          />
          <FieldError id="post-title-error" message={show("title")} />
        </div>

        {isReview && (
          <fieldset>
            <div className="flex items-baseline justify-between">
              <legend className="text-sm font-semibold">
                받은 질문 <span className="font-normal text-zinc-500">(선택, 최대 {REVIEW_QUESTIONS_MAX}개)</span>
              </legend>
            </div>
            <ol className="mt-2 space-y-2">
              {questions.map((q, index) => (
                <li key={index} className="flex items-center gap-2">
                  <span className="w-7 shrink-0 text-sm font-bold text-orange-600">Q{index + 1}</span>
                  <input
                    value={q}
                    onChange={(e) => setQuestions(questions.map((old, i) => (i === index ? e.target.value : old)))}
                    maxLength={REVIEW_QUESTION_MAX + 20}
                    placeholder={index === 0 ? "예: 최근 프로젝트에서 가장 어려웠던 문제는?" : "질문을 적어 주세요"}
                    aria-label={`받은 질문 ${index + 1}`}
                    className={`${inputClass} mt-0 ${q.trim().length > REVIEW_QUESTION_MAX ? "border-red-400" : "border-stone-300 dark:border-zinc-700"}`}
                  />
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQuestions(questions.filter((_, i) => i !== index))}
                      aria-label={`${index + 1}번째 질문 지우기`}
                      className="shrink-0 rounded-full px-2 py-1 text-lg leading-none text-zinc-400 hover:bg-stone-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {questions.length < REVIEW_QUESTIONS_MAX && (
              <button
                type="button"
                onClick={() => setQuestions([...questions, ""])}
                className="mt-2 ml-9 text-sm font-semibold text-orange-700 hover:underline dark:text-orange-300"
              >
                + 질문 추가
              </button>
            )}
            <FieldError message={show("questions")} />
          </fieldset>
        )}

        <div>
          <div className="flex items-baseline justify-between">
            <FieldLabel htmlFor="post-body" required={isReview}>
              {isReview ? "후기" : "내용"}
            </FieldLabel>
            <Counter value={body.trim().length} max={POST_BODY_MAX} />
          </div>
          <textarea
            id="post-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={isReview ? 8 : 12}
            placeholder={
              board === "notice"
                ? "회원에게 알릴 내용을 적어 주세요."
                : "면접 분위기, 진행 방식, 준비하며 도움이 된 점을 나눠 주세요."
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

        {isReview ? (
          <div className="rounded-2xl bg-stone-50 px-4 py-3 text-xs leading-5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            <p className="font-semibold">후기를 쓰기 전에 확인해 주세요</p>
            <ul className="mt-1 list-disc pl-4">
              <li>면접관이나 다른 지원자의 실명, 연락처는 쓰지 마세요.</li>
              <li>회사 기밀이나 비공개로 해 달라고 안내받은 내용은 쓰지 마세요.</li>
              <li>비방이나 사실이 아닌 내용은 관리자가 지울 수 있어요.</li>
              <li>작성한 글과 닉네임은 로그인하지 않은 사람도 볼 수 있어요.</li>
            </ul>
          </div>
        ) : (
          <p className="rounded-2xl bg-stone-50 px-4 py-3 text-xs leading-5 text-zinc-500 dark:bg-zinc-800">
            공지사항은 로그인하지 않은 사람도 볼 수 있어요.
          </p>
        )}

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

function FieldLabel({ htmlFor, required, children }: { htmlFor: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-semibold">
      {children}
      {required ? <span className="ml-0.5 text-orange-600">*</span> : <span className="ml-1 font-normal text-zinc-500">(선택)</span>}
    </label>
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

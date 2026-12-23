"use client";

// 마이페이지 맨 아래 회원 탈퇴. 지워지는 것을 보여 주고, "탈퇴"를 직접 입력해야 진행합니다.

import { useState } from "react";
import { deleteMyAccount } from "@/lib/account";
import { toUserMessage } from "@/lib/user-error";

const CONFIRM_WORD = "탈퇴";

export default function WithdrawSection({ isAdmin, onWithdrawn }: { isAdmin: boolean; onWithdrawn: () => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setTyped("");
    setError(null);
  }

  async function withdraw() {
    if (typed.trim() !== CONFIRM_WORD || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteMyAccount();
      onWithdrawn();
    } catch (e) {
      setError(toUserMessage(e, "탈퇴하지 못했어요."));
      setBusy(false);
    }
  }

  return (
    <section className="mt-10 rounded-2xl border border-red-200 bg-white p-5 dark:border-red-900/60 dark:bg-zinc-950">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold">회원 탈퇴</h2>
          <p className="mt-1 text-sm text-zinc-500">계정과 저장된 모든 기록을 바로 지워요. 되돌릴 수 없어요.</p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
          >
            탈퇴하기
          </button>
        )}
      </div>

      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void withdraw();
          }}
          className="mt-4 rounded-xl bg-red-50 p-4 text-sm dark:bg-red-950/40"
        >
          <p className="font-semibold text-red-800 dark:text-red-200">탈퇴하면 아래 정보가 즉시 삭제돼요.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-red-900/80 dark:text-red-100/80">
            <li>구글 로그인 정보(이메일)와 닉네임</li>
            <li>동의 기록</li>
            <li>저장된 연습 기록: 분석 수치, 질문·답변, AI 피드백</li>
            <li>커뮤니티에 쓴 공지와 면접 후기</li>
            {isAdmin && <li className="font-semibold">관리자 권한 (다른 관리자가 없으면 공지·FAQ를 관리할 사람이 없어져요)</li>}
          </ul>
          <p className="mt-3 text-xs leading-5 text-red-900/70 dark:text-red-100/70">
            같은 구글 계정으로 다시 가입할 수 있지만, 지운 기록은 되살릴 수 없어요.
            {isAdmin && " 관리자 지정·해제 기록은 개인정보 처리방침에 따라 1년 동안 보관돼요."}
          </p>

          <label className="mt-4 block font-semibold text-red-900 dark:text-red-100">
            계속하려면 아래 칸에 <span className="rounded bg-white px-1.5 py-0.5 dark:bg-zinc-900">{CONFIRM_WORD}</span>라고 적어 주세요.
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              disabled={busy}
              aria-label={`확인 문구: ${CONFIRM_WORD}`}
              className="mt-2 block w-full max-w-xs rounded-xl border border-red-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:ring-2 focus:ring-red-200 dark:border-red-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:ring-red-900"
            />
          </label>

          {error && (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={typed.trim() !== CONFIRM_WORD || busy}
              className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {busy ? "지우는 중…" : "모든 기록 지우고 탈퇴"}
            </button>
            <button
              type="button"
              onClick={close}
              disabled={busy}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2 font-semibold dark:border-zinc-700 dark:bg-zinc-900"
            >
              취소
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

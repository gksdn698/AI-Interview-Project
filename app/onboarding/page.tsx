"use client";

// 첫 로그인: 닉네임과 개인정보 수집·이용 동의 (/onboarding?next=...)
// - 필수: 서비스 이용(로그인, 닉네임) + 만 14세 이상 확인
// - 선택: 분석 수치 저장과 질문·답변·AI 피드백 저장은 각각 동의를 받습니다.
// - 동의하지 않고 나가면 방금 만들어진 계정(이메일)을 바로 삭제합니다.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { completeOnboarding, NICKNAME_MAX, PRIVACY_VERSION, safeNext, signOut, validateNickname } from "@/lib/account";
import { getSupabase } from "@/lib/supabase";
import { useAccount } from "@/lib/use-account";
import { toUserMessage } from "@/lib/user-error";

export default function OnboardingPage() {
  const router = useRouter();
  const { account } = useAccount();
  const [nickname, setNickname] = useState("");
  const [age, setAge] = useState(false);
  const [service, setService] = useState(false);
  const [practiceSync, setPracticeSync] = useState(false);
  const [practiceContent, setPracticeContent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = () => safeNext(new URLSearchParams(window.location.search).get("next"));

  // 이미 가입을 마쳤거나 로그인하지 않았으면 이 화면에 있을 필요가 없음
  useEffect(() => {
    if (account.status === "ready") router.replace(next());
    if (account.status === "signed-out" || account.status === "disabled") router.replace("/");
  }, [account.status, router]);

  const nicknameProblem = nickname ? validateNickname(nickname) : null;
  const canSubmit = !busy && age && service && !!nickname.trim() && !nicknameProblem;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await completeOnboarding({ nickname, practiceSync, practiceContent });
      router.replace(next());
    } catch (err) {
      setError(toUserMessage(err, "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."));
      setBusy(false);
    }
  }

  async function leave() {
    setBusy(true);
    try {
      // 동의 전이라 아무것도 남기지 않도록 계정 자체를 삭제
      await getSupabase()?.rpc("delete_my_account");
    } finally {
      await signOut();
      router.replace("/");
    }
  }

  if (account.status !== "needs-onboarding") {
    return <main className="flex flex-1 items-center justify-center p-6 text-sm text-zinc-500">불러오는 중…</main>;
  }

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-5 py-10 text-[15px]">
      <h1 className="text-2xl font-bold">take2에 오신 걸 환영해요</h1>
      <p className="mt-2 text-sm text-zinc-500">
        닉네임을 정하고 아래 내용에 동의하면 가입이 끝나요. 로그인하지 않아도 면접 연습은 모두 할 수 있어요.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-6">
        <label className="block">
          <span className="text-sm font-semibold">닉네임</span>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={NICKNAME_MAX + 5}
            placeholder="화면에 보일 이름 (실명이 아니어도 돼요)"
            className="mt-2 w-full rounded-xl border border-zinc-300 bg-transparent px-4 py-3 dark:border-zinc-700"
            autoFocus
          />
          <span className={`mt-1 block text-xs ${nicknameProblem ? "text-red-600" : "text-zinc-500"}`}>
            {nicknameProblem ?? `1~${NICKNAME_MAX}자`}
          </span>
        </label>

        <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="text-sm font-semibold">개인정보 수집·이용 안내</h2>
          <table className="mt-3 w-full text-left text-xs">
            <thead className="text-zinc-500">
              <tr>
                <th className="py-1 pr-2 font-medium">구분</th>
                <th className="py-1 pr-2 font-medium">항목</th>
                <th className="py-1 pr-2 font-medium">목적</th>
                <th className="py-1 font-medium">보유 기간</th>
              </tr>
            </thead>
            <tbody className="align-top">
              <tr className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="py-2 pr-2 font-semibold">필수</td>
                <td className="py-2 pr-2">이메일(구글 로그인), 닉네임</td>
                <td className="py-2 pr-2">로그인, 화면 표시</td>
                <td className="py-2">회원 탈퇴 시까지</td>
              </tr>
              <tr className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="py-2 pr-2 font-semibold">선택</td>
                <td className="py-2 pr-2">연습 분석 수치(말 속도, 말버릇 횟수, 답변 시간)</td>
                <td className="py-2 pr-2">여러 기기에서 연습 기록 확인</td>
                <td className="py-2">저장 후 1년, 또는 동의 철회·탈퇴 시까지</td>
              </tr>
              <tr className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="py-2 pr-2 font-semibold">선택</td>
                <td className="py-2 pr-2">질문·답변 텍스트, AI 요약·문항별 피드백</td>
                <td className="py-2 pr-2">이전 답변과 개선점 다시 확인</td>
                <td className="py-2">저장 후 1년, 또는 동의 철회·탈퇴 시까지</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-3 text-xs text-zinc-500">
            음성 파일과 구글 계정의 이름·프로필 사진은 저장하지 않아요. 답변 텍스트와 AI 피드백은 별도 동의가 있어야 저장돼요.
            각 선택 동의를 거부해도 모든 기능을 쓸 수 있어요. 자세한 내용은{" "}
            <Link href="/privacy" target="_blank" className="underline">
              개인정보 처리방침({PRIVACY_VERSION})
            </Link>
            을 확인해 주세요.
          </p>
        </section>

        <div className="space-y-3 text-sm">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} className="mt-1 h-4 w-4" />
            <span>
              <b>[필수]</b> 만 14세 이상입니다.
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={service} onChange={(e) => setService(e.target.checked)} className="mt-1 h-4 w-4" />
            <span>
              <b>[필수]</b> 이메일과 닉네임 수집·이용에 동의합니다.
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={practiceSync}
              onChange={(e) => setPracticeSync(e.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>
              <b>[선택]</b> 연습 분석 수치를 서버에 저장하는 데 동의합니다.
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={practiceContent}
              onChange={(e) => setPracticeContent(e.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>
              <b>[선택]</b> 질문·답변 텍스트와 AI 피드백을 서버에 저장하는 데 동의합니다. 음성 파일은 저장하지 않아요.
            </span>
          </label>
        </div>

        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!canSubmit}
            className="h-12 rounded-xl bg-orange-500 px-6 font-semibold text-white disabled:opacity-40"
          >
            {busy ? "저장 중…" : "동의하고 시작하기"}
          </button>
          <button type="button" onClick={leave} disabled={busy} className="h-12 px-3 text-sm text-zinc-500 underline">
            동의하지 않고 나가기 (계정 삭제)
          </button>
        </div>
      </form>
    </main>
  );
}

"use client";

// 회원가입 (/signup)
// 가입은 구글 계정으로만 받습니다. 구글 계정을 고른 뒤 /onboarding에서 닉네임과 동의를 받고 첫 화면으로 돌아갑니다.
// 비밀번호는 이 서비스가 받거나 저장하지 않습니다.

import Link from "next/link";
import { useState } from "react";
import AuthButton, { GoogleMark } from "@/app/auth-button";
import { signInWithGoogle } from "@/lib/account";
import { useAccount } from "@/lib/use-account";

const BENEFITS = [
  { title: "면접 기록 저장", detail: "연습한 면접과 문항별 분석 수치가 계정에 쌓여요." },
  { title: "성장 그래프", detail: "마이페이지에서 말 속도와 말버릇이 어떻게 변하는지 볼 수 있어요." },
  { title: "AI 피드백 다시 보기", detail: "동의하면 질문·답변과 AI 피드백을 나중에 다시 볼 수 있어요." },
];

const STEPS = ["구글 계정 고르기", "닉네임 정하고 동의하기", "첫 화면으로 돌아와 연습 시작"];

export default function SignupPage() {
  const { account } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signUp() {
    setBusy(true);
    setError(null);
    try {
      // 가입을 마치면 첫 화면으로 돌아갑니다.
      await signInWithGoogle("/");
    } catch {
      setError("구글 가입 화면을 열지 못했어요. 잠시 후 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen w-full bg-[#f3f0e9] px-5 py-7 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="text-2xl font-black tracking-tight text-orange-600">
            take2
          </Link>
          <AuthButton />
        </header>

        <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
          <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#1f2d3d] px-6 py-7 text-white shadow-xl shadow-slate-900/10 sm:px-10 sm:py-10">
            <div aria-hidden="true" className="absolute -right-20 -top-24 h-72 w-72 rounded-full border border-white/10" />
            <div aria-hidden="true" className="absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/10" />
            <div className="relative">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-orange-200">Take2 · Membership</p>
              <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                연습한 만큼
                <br />
                기록으로 남겨요
              </h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-300 sm:text-base">
                가입하지 않아도 면접 연습은 모두 할 수 있어요. 가입하면 연습 기록이 쌓여서 내가 얼마나 나아졌는지 볼 수 있어요.
              </p>
              <ul className="mt-8 space-y-4">
                {BENEFITS.map((benefit) => (
                  <li key={benefit.title} className="flex gap-3">
                    <span aria-hidden="true" className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-orange-500 text-xs font-bold">
                      ✓
                    </span>
                    <div>
                      <p className="font-semibold">{benefit.title}</p>
                      <p className="mt-0.5 text-sm leading-6 text-slate-300">{benefit.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">Sign up</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">회원가입</h2>

            {account.status === "loading" ? (
              <p className="mt-6 text-sm text-zinc-500">확인하는 중…</p>
            ) : account.status === "disabled" ? (
              <div className="mt-6 space-y-4">
                <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                  지금은 회원가입 기능을 쓸 수 없어요. 로그인 없이 면접 연습은 그대로 할 수 있어요.
                </p>
                <Link href="/" className="block rounded-2xl bg-orange-500 px-6 py-3.5 text-center font-semibold text-white hover:bg-orange-600">
                  면접 연습하러 가기
                </Link>
              </div>
            ) : account.status === "needs-onboarding" ? (
              <div className="mt-6 space-y-4">
                <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                  구글 계정 연결은 끝났어요. 닉네임과 동의만 남았어요.
                </p>
                <Link
                  href="/onboarding?next=%2F"
                  className="block rounded-2xl bg-orange-500 px-6 py-3.5 text-center font-semibold text-white hover:bg-orange-600"
                >
                  가입 마무리하기
                </Link>
              </div>
            ) : account.status === "ready" ? (
              <div className="mt-6 space-y-4">
                <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                  {account.nickname}님은 이미 가입했어요.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Link href="/" className="rounded-2xl bg-orange-500 px-6 py-3.5 text-center font-semibold text-white hover:bg-orange-600">
                    면접 연습하러 가기
                  </Link>
                  <Link
                    href="/mypage"
                    className="rounded-2xl border border-stone-300 px-6 py-3.5 text-center font-semibold hover:bg-stone-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    마이페이지
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm leading-6 text-zinc-500">구글 계정으로 10초 만에 가입할 수 있어요.</p>

                <ol className="mt-6 space-y-3">
                  {STEPS.map((step, index) => (
                    <li key={step} className="flex items-center gap-3 text-sm">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-orange-50 text-xs font-bold text-orange-700 dark:bg-orange-950 dark:text-orange-300">
                        {index + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>

                <button
                  type="button"
                  onClick={signUp}
                  disabled={busy}
                  className="mt-7 flex w-full items-center justify-center gap-3 rounded-2xl border border-stone-300 bg-white px-6 py-3.5 font-semibold text-slate-800 shadow-sm hover:bg-stone-50 disabled:cursor-wait disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  <GoogleMark />
                  {busy ? "구글로 이동 중…" : "구글 계정으로 가입하기"}
                </button>
                {error && (
                  <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
                    {error}
                  </p>
                )}

                <p className="mt-4 text-xs leading-5 text-zinc-500">
                  구글에서는 이메일 주소만 받아요. 이름과 프로필 사진은 쓰지도 저장하지도 않아요. 자세한 내용은{" "}
                  <Link href="/privacy" className="font-semibold underline underline-offset-2">
                    개인정보 처리방침
                  </Link>
                  에서 볼 수 있어요.
                </p>

                <div className="mt-6 border-t border-stone-200 pt-5 text-center text-sm text-zinc-500 dark:border-zinc-800">
                  이미 가입했나요? 같은 버튼으로 로그인돼요.
                  <br />
                  <Link href="/" className="mt-2 inline-block font-semibold text-orange-700 underline underline-offset-4 dark:text-orange-300">
                    가입하지 않고 연습하기
                  </Link>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

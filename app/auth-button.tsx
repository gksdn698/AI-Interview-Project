"use client";

// 헤더의 로그인 버튼. 로그인은 선택 기능이라 환경변수가 없으면 아무것도 그리지 않습니다.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signInWithGoogle, signOut } from "@/lib/account";
import { useAccount } from "@/lib/use-account";

export default function AuthButton() {
  const { account } = useAccount();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (account.status === "disabled") return null;
  if (account.status === "loading") return <span className="h-9 w-24" aria-hidden="true" />;

  const pill =
    "inline-flex h-9 items-center gap-2 rounded-full border border-stone-300 bg-white/70 px-3 text-xs font-semibold text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200";

  if (account.status === "signed-out") {
    return (
      <span className="flex items-center gap-2">
        {error && <span className="text-xs text-red-600">{error}</span>}
        {pathname !== "/signup" && (
          <Link
            href="/signup"
            className="inline-flex h-9 items-center rounded-full bg-orange-500 px-4 text-xs font-semibold text-white hover:bg-orange-600"
          >
            회원가입
          </Link>
        )}
        <button
          type="button"
          disabled={busy}
          className={pill}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await signInWithGoogle(window.location.pathname + window.location.search);
            } catch {
              setError("로그인 화면을 열지 못했어요.");
              setBusy(false);
            }
          }}
        >
          <GoogleMark />
          {busy ? "이동 중…" : "구글로 로그인"}
        </button>
      </span>
    );
  }

  if (account.status === "needs-onboarding") {
    return (
      <Link href="/onboarding" className={pill}>
        가입 마무리하기
      </Link>
    );
  }

  // 마이페이지는 주 메뉴에 있으니 여기서는 이름(누르면 마이페이지)과 로그아웃만 보여 줍니다.
  return (
    <span className="flex items-center gap-3">
      <Link
        href="/mypage"
        className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 hover:text-orange-600 dark:text-zinc-100"
      >
        {account.nickname}님
        {account.isAdmin && (
          <span className="rounded-md bg-[#1f2d3d] px-1.5 py-0.5 text-[10px] font-bold leading-4 text-orange-200 dark:bg-orange-950">
            관리자
          </span>
        )}
      </Link>
      <span aria-hidden="true" className="h-3.5 w-px bg-stone-300 dark:bg-zinc-700" />
      <button
        type="button"
        className="text-xs font-medium text-slate-500 hover:text-orange-600 dark:text-zinc-400"
        onClick={async () => {
          await signOut();
        }}
      >
        로그아웃
      </button>
    </span>
  );
}

export function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

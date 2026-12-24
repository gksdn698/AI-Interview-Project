"use client";

// 구글 로그인 후 돌아오는 곳 (/auth/callback?code=...&next=...)
// Supabase 브라우저 클라이언트가 주소의 code를 세션으로 바꾸는 동안 기다렸다가,
// 첫 로그인이면 /onboarding(닉네임·동의), 아니면 원래 보던 화면으로 보냅니다.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadAccount, safeNext } from "@/lib/account";
import { errorCodeOf, sendLog } from "@/lib/logger";
import { getSupabase } from "@/lib/supabase";
import { toUserMessage } from "@/lib/user-error";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const next = safeNext(params.get("next"));
      const supabase = getSupabase();
      if (!supabase) throw new Error("로그인 기능이 설정되지 않았어요.");

      // 사용자가 구글 화면에서 취소한 경우 등
      const providerError = params.get("error_description") ?? params.get("error");
      if (providerError) throw new Error("로그인이 취소됐거나 완료되지 않았어요.");

      const { error: initError } = await supabase.auth.initialize();
      if (initError) throw initError;
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("로그인 정보를 확인하지 못했어요. 다시 시도해 주세요.");

      const account = await loadAccount();
      sendLog({ event: "login_callback", level: "info" });
      if (!alive) return;
      if (account.status === "needs-onboarding") {
        router.replace(`/onboarding?next=${encodeURIComponent(next)}`);
      } else {
        router.replace(next);
      }
    })().catch((e: unknown) => {
      sendLog({ event: "login_callback", level: "error", errorCode: errorCodeOf(e) });
      if (alive) setError(toUserMessage(e, "로그인 중 문제가 생겼어요."));
    });
    return () => {
      alive = false;
    };
  }, [router]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      {error ? (
        <>
          <h1 className="text-xl font-bold">로그인하지 못했어요</h1>
          <p className="text-sm text-zinc-500">{error}</p>
          <p className="text-sm text-zinc-500">로그인하지 않아도 면접 연습은 모두 할 수 있어요.</p>
          <Link href="/" className="rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white">
            첫 화면으로
          </Link>
        </>
      ) : (
        <p className="text-sm text-zinc-500">로그인 확인 중…</p>
      )}
    </main>
  );
}

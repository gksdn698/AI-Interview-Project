"use client";

import { useCallback, useEffect, useState } from "react";
import { loadAccount, type AccountState } from "@/lib/account";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

/** 로그인 상태를 읽고, 로그인·로그아웃이 일어나면 다시 읽습니다. */
export function useAccount() {
  const [account, setAccount] = useState<AccountState>(
    isSupabaseConfigured ? { status: "loading" } : { status: "disabled" },
  );

  const refresh = useCallback(async () => {
    try {
      setAccount(await loadAccount());
    } catch {
      // 네트워크 오류 등: 로그인 기능만 잠시 숨기고 나머지 앱은 그대로 동작
      setAccount({ status: "signed-out" });
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let alive = true;
    loadAccount()
      .then((a) => alive && setAccount(a))
      .catch(() => alive && setAccount({ status: "signed-out" }));
    const { data } = supabase.auth.onAuthStateChange((event) => {
      // 콜백 안에서 Supabase를 바로 다시 부르면 교착될 수 있어 다음 틱으로 미룸
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setTimeout(() => {
          if (alive) void refresh();
        }, 0);
      }
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [refresh]);

  return { account, refresh };
}

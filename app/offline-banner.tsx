"use client";

// 인터넷 연결이 끊기면 모든 화면 아래쪽 가운데에 안내를 띄웁니다.
// 연결이 돌아오면 저절로 사라집니다. 면접 진행 화면에서도 보입니다.

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export default function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true, // 서버에서 그릴 때는 연결된 것으로 봅니다.
  );
  if (online) return null;

  return (
    <div
      role="alert"
      className="fixed bottom-5 left-1/2 z-[60] w-[min(92vw,30rem)] -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-3 text-center text-sm font-medium leading-6 text-white shadow-xl [word-break:keep-all] dark:bg-zinc-800"
    >
      인터넷 연결이 끊겼어요. 연결되면 AI 피드백과 기록 저장을 다시 쓸 수 있어요.
    </div>
  );
}

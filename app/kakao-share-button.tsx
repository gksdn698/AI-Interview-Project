"use client";

// 카카오톡 공유 버튼. icon은 PC 헤더용 동그란 아이콘, full은 글자가 있는 버튼입니다.
// NEXT_PUBLIC_KAKAO_JS_KEY가 없으면 보이지 않습니다.

import { useState } from "react";
import { kakaoShareEnabled, loadKakao, shareToKakao, type ShareContent } from "@/lib/kakao-share";
import { toUserMessage } from "@/lib/user-error";

export default function KakaoShareButton({
  content,
  variant = "full",
}: {
  content: ShareContent;
  variant?: "icon" | "full";
}) {
  const [error, setError] = useState<string | null>(null);
  if (!kakaoShareEnabled) return null;

  async function share() {
    setError(null);
    try {
      await shareToKakao(content);
    } catch (e) {
      setError(toUserMessage(e, "카카오톡 공유를 열지 못했어요."));
    }
  }

  const icon = variant === "icon";
  return (
    <div className="relative">
      <button
        type="button"
        onClick={share}
        // 누르기 직전에 SDK를 미리 불러옵니다. 실패는 눌렀을 때 안내합니다.
        onPointerEnter={() => void loadKakao().catch(() => {})}
        aria-label={icon ? "카카오톡으로 take2 공유하기" : undefined}
        title={icon ? "카카오톡으로 take2 공유하기" : undefined}
        className={
          icon
            ? "grid h-9 w-9 place-items-center rounded-full text-slate-500 transition-colors hover:bg-orange-50 hover:text-orange-600 dark:text-zinc-400 dark:hover:bg-zinc-900"
            : "inline-flex items-center gap-2 rounded-xl bg-[#FEE500] px-4 py-2 text-sm font-semibold text-[#191919] hover:bg-[#f2da00]"
        }
      >
        <TalkIcon />
        {!icon && "카카오톡 공유하기"}
      </button>
      {error && (
        <p
          role="alert"
          className={
            icon
              ? "absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-stone-200 bg-white p-3 text-xs leading-5 text-red-600 shadow-lg dark:border-zinc-800 dark:bg-zinc-950"
              : "mt-2 text-sm text-red-600"
          }
        >
          {error}
        </p>
      )}
    </div>
  );
}

function TalkIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true">
      <path d="M12 3.5c-5.2 0-9.5 3.3-9.5 7.4 0 2.6 1.8 4.9 4.4 6.2l-.9 3.4c-.1.3.2.6.5.4l4-2.7c.5.1 1 .1 1.5.1 5.2 0 9.5-3.3 9.5-7.4S17.2 3.5 12 3.5z" />
    </svg>
  );
}

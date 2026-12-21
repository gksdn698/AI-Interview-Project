"use client";

// 오른쪽 아래에 떠 있는 FAQ 챗봇 버튼. 면접 진행 화면과 /faq(화면 안에 챗봇이 있음)에서는 보이지 않습니다.

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import FaqChat from "@/app/faq-chat";

const HIDDEN_PREFIXES = ["/interview", "/auth", "/faq"];

export default function FaqChatWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label="FAQ 챗봇"
          data-no-swipe
          className="fixed inset-x-3 bottom-3 top-20 z-50 flex flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl shadow-slate-900/20 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:top-auto sm:h-[34rem] sm:w-[23rem] dark:border-zinc-800 dark:bg-zinc-950"
        >
          <header className="flex shrink-0 items-center justify-between bg-[#1f2d3d] px-4 py-3 text-white">
            <div>
              <p className="text-sm font-bold">무엇이든 물어보세요</p>
              <p className="text-[11px] text-slate-300">FAQ에 있는 내용으로 답해요</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="챗봇 닫기"
              className="grid h-9 w-9 place-items-center rounded-xl hover:bg-white/10"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          <div className="min-h-0 flex-1">
            <FaqChat compact onNavigate={() => setOpen(false)} />
          </div>
        </section>
      )}

      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="FAQ 챗봇 열기"
          className="fixed bottom-5 right-5 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-[#1f2d3d] pl-4 pr-5 text-sm font-bold text-white shadow-lg shadow-slate-900/25 transition hover:-translate-y-0.5 sm:bottom-6 sm:right-6"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-orange-300" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            <path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.5M12 16.5h.01" />
          </svg>
          궁금한 점
        </button>
      )}
    </>
  );
}

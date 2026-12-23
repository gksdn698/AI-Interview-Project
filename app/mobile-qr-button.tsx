"use client";

// 넓은 화면(PC) 헤더의 "휴대폰으로 열기" 버튼.
// 누르면 지금 보고 있는 페이지 주소를 QR 코드로 보여 줘서, 휴대폰 카메라로 찍으면 같은 페이지가 열립니다.
// QR 코드는 브라우저 안에서 직접 만들기 때문에 주소가 외부 QR 서비스로 나가지 않습니다.
// 로그인 상태는 QR로 넘어가지 않습니다. 휴대폰에서는 따로 로그인해야 합니다.

import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";

type QrState = { url: string; image: string | null; localOnly: boolean };

/** 이 컴퓨터 안에서만 열리는 주소라 휴대폰에서는 열 수 없는지. */
function isLocalOnly(hostname: string): boolean {
  return hostname === "localhost" || hostname === "[::1]" || hostname.startsWith("127.");
}

export default function MobileQrButton() {
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState<QrState | null>(null);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const url = window.location.href;
    const localOnly = isLocalOnly(window.location.hostname);
    setCopied(false);
    setQr({ url, image: null, localOnly });
    setOpen(true);
    try {
      const image = await QRCode.toDataURL(url, {
        width: 360,
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: "#18181b", light: "#ffffff" },
      });
      setQr({ url, image, localOnly });
    } catch {
      setQr({ url, image: null, localOnly });
    }
  }

  // 바깥을 누르거나 Esc를 누르면 닫습니다.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function copyLink() {
    if (!qr) return;
    try {
      await navigator.clipboard.writeText(qr.url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="mobile-qr-panel"
        aria-label="휴대폰으로 열기"
        title="휴대폰으로 열기"
        className={`grid h-9 w-9 place-items-center rounded-full text-slate-500 transition-colors hover:bg-orange-50 hover:text-orange-600 dark:text-zinc-400 dark:hover:bg-zinc-900 ${open ? "bg-orange-50 text-orange-600 dark:bg-zinc-900" : ""}`}
      >
        <PhoneIcon />
      </button>

      {open && qr && (
        <div
          id="mobile-qr-panel"
          role="dialog"
          aria-label="휴대폰으로 열기"
          className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-stone-200 bg-white p-5 text-slate-900 shadow-xl shadow-slate-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
        >
          <p className="text-sm font-bold">휴대폰으로 이어서 보기</p>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-zinc-400">
            휴대폰 카메라로 QR 코드를 찍으면 지금 이 페이지가 열려요.
          </p>

          <div className="mt-4 grid place-items-center rounded-xl border border-stone-200 bg-white p-3 dark:border-zinc-800">
            {qr.image ? (
              // QR 이미지는 브라우저에서 만든 data URL이라 next/image 최적화가 필요 없습니다.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr.image} alt="지금 페이지로 가는 QR 코드" width={180} height={180} className="h-[180px] w-[180px]" />
            ) : (
              <span className="grid h-[180px] w-[180px] place-items-center text-xs text-slate-400">QR 코드를 만드는 중…</span>
            )}
          </div>

          {qr.localOnly && (
            <p role="alert" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              지금은 이 컴퓨터 안에서만 열리는 주소라 휴대폰에서는 열리지 않아요. 배포된 사이트에서 이용해 주세요.
            </p>
          )}

          <p className="mt-3 break-all text-[11px] leading-4 text-slate-400">{qr.url}</p>

          <button
            type="button"
            onClick={copyLink}
            className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-full bg-orange-500 text-xs font-semibold text-white hover:bg-orange-600"
          >
            {copied ? "링크를 복사했어요" : "링크 복사"}
          </button>
          <p className="mt-3 text-[11px] leading-4 text-slate-400">로그인은 휴대폰에서 따로 해야 해요.</p>
        </div>
      )}
    </div>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </svg>
  );
}

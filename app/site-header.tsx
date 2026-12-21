"use client";

// 모든 화면 위쪽의 공통 헤더.
// 넓은 화면: 큰 메뉴에 마우스를 올리거나 키보드로 들어가면 모든 하위 메뉴가 한 번에 펼쳐집니다.
// 좁은 화면: 햄버거 버튼으로 전체 메뉴를 엽니다.
// 면접 진행 화면(/interview)에서는 실수로 나가지 않도록 보이지 않습니다.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import AuthButton from "@/app/auth-button";

type MenuGroup = {
  label: string;
  href: string;
  /** 이 경로들에 있으면 메뉴에 밑줄을 그어 현재 위치를 보여 줍니다. */
  match: (pathname: string) => boolean;
  items: { label: string; href: string }[];
};

const MENU: MenuGroup[] = [
  {
    label: "면접 연습",
    href: "/",
    match: (p) => p === "/" || p.startsWith("/speech-test"),
    items: [
      { label: "면접 시작하기", href: "/" },
      { label: "마이크 점검", href: "/speech-test" },
    ],
  },
  {
    label: "커뮤니티",
    href: "/community",
    match: (p) => p.startsWith("/community"),
    items: [
      { label: "공지사항", href: "/community?board=notice" },
      { label: "면접 후기", href: "/community?board=review" },
      { label: "후기 쓰기", href: "/community/write?board=review" },
    ],
  },
  {
    label: "마이페이지",
    href: "/mypage",
    match: (p) => p.startsWith("/mypage") || p.startsWith("/signup") || p.startsWith("/onboarding"),
    items: [
      { label: "연습 기록", href: "/mypage" },
      { label: "회원가입", href: "/signup" },
    ],
  },
  {
    label: "이용 안내",
    href: "/privacy",
    match: (p) => p.startsWith("/privacy"),
    items: [{ label: "개인정보 처리방침", href: "/privacy" }],
  },
];

const HIDDEN_PREFIXES = ["/interview", "/auth"];

export default function SiteHeader() {
  const pathname = usePathname();
  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;
  // 화면을 옮길 때마다 펼친 메뉴를 닫은 상태로 새로 시작합니다.
  return <HeaderBar key={pathname} pathname={pathname} />;
}

function HeaderBar({ pathname }: { pathname: string }) {
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!megaOpen && !mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMegaOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [megaOpen, mobileOpen]);

  const close = () => {
    setMegaOpen(false);
    setMobileOpen(false);
  };

  return (
    <header
      className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 text-slate-900 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95 dark:text-zinc-100"
      onMouseLeave={() => setMegaOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMegaOpen(false);
      }}
    >
      <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" onClick={close} className="shrink-0 text-2xl font-black tracking-tight text-orange-600">
          take2
        </Link>

        {/* 넓은 화면 메뉴 */}
        <nav aria-label="주 메뉴" className="hidden h-full flex-1 justify-center lg:flex">
          <ul className="flex h-full" onMouseEnter={() => setMegaOpen(true)} onFocus={() => setMegaOpen(true)}>
            {MENU.map((group) => {
              const active = group.match(pathname);
              return (
                <li key={group.label} className="relative h-full w-40">
                  <Link
                    href={group.href}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-full items-center justify-center border-b-[3px] text-[17px] font-bold transition-colors ${
                      active
                        ? "border-orange-500 text-orange-600"
                        : "border-transparent hover:border-orange-300 hover:text-orange-600"
                    }`}
                  >
                    {group.label}
                  </Link>
                  <ul
                    className={`absolute left-0 right-0 top-full z-50 space-y-2.5 px-5 pt-6 ${megaOpen ? "block" : "hidden"}`}
                  >
                    {group.items.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={close}
                          className="block whitespace-nowrap text-[15px] text-slate-600 hover:font-semibold hover:text-orange-600 dark:text-zinc-300"
                        >
                          <span aria-hidden="true" className="mr-1.5 text-stone-400">
                            ·
                          </span>
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden shrink-0 lg:block">
          <AuthButton />
        </div>

        {/* 좁은 화면: 메뉴 버튼 */}
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          aria-label={mobileOpen ? "메뉴 닫기" : "메뉴 열기"}
          className="grid h-10 w-10 place-items-center rounded-xl border border-stone-300 lg:hidden dark:border-zinc-700"
        >
          <MenuIcon open={mobileOpen} />
        </button>
      </div>

      {/* 넓은 화면: 하위 메뉴 배경판 (하위 메뉴는 각 큰 메뉴 아래에 그려집니다) */}
      {megaOpen && (
        <div
          aria-hidden="true"
          className="absolute left-0 right-0 top-full hidden h-40 border-y border-stone-200 bg-white shadow-lg shadow-slate-900/5 lg:block dark:border-zinc-800 dark:bg-zinc-950"
        />
      )}

      {/* 좁은 화면: 전체 메뉴 */}
      {mobileOpen && (
        <div
          id="mobile-menu"
          className="absolute left-0 right-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-stone-200 bg-white shadow-lg lg:hidden dark:border-zinc-800 dark:bg-zinc-950"
        >
          <div className="mx-auto max-w-6xl px-5 py-5 sm:px-8">
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-4 dark:border-zinc-800">
              <AuthButton />
            </div>
            <nav aria-label="전체 메뉴" className="mt-2 grid gap-x-6 sm:grid-cols-2">
              {MENU.map((group) => (
                <div key={group.label} className="border-b border-stone-100 py-4 last:border-b-0 dark:border-zinc-900">
                  <Link
                    href={group.href}
                    onClick={close}
                    className={`text-base font-bold ${group.match(pathname) ? "text-orange-600" : ""}`}
                  >
                    {group.label}
                  </Link>
                  <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
                    {group.items.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={close}
                          className="block py-1 text-sm text-slate-600 hover:text-orange-600 dark:text-zinc-300"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      {open ? (
        <path d="M6 6l12 12M18 6L6 18" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" />
      )}
    </svg>
  );
}

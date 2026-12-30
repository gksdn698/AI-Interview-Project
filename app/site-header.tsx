"use client";

// 모든 화면 위쪽의 공통 헤더.
// 넓은 화면: 큰 메뉴에 마우스를 올리거나 키보드로 들어가면 모든 하위 메뉴가 한 번에 펼쳐집니다.
// 좁은 화면: 화면을 왼쪽에서 오른쪽으로 밀거나 메뉴 버튼을 누르면 왼쪽에서 메뉴가 나옵니다.
//   메뉴가 열려 있는 동안 뒤 화면은 스크롤되지 않습니다.
// 면접 진행 화면(/interview)에서는 실수로 나가지 않도록 보이지 않습니다.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import AuthButton from "@/app/auth-button";
import KakaoShareButton from "@/app/kakao-share-button";
import MobileQrButton from "@/app/mobile-qr-button";
import { SITE_SHARE } from "@/lib/kakao-share";
import { useAccount } from "@/lib/use-account";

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
    href: "/faq",
    match: (p) => p.startsWith("/faq") || p.startsWith("/privacy"),
    items: [
      { label: "자주 묻는 질문", href: "/faq" },
      { label: "개인정보 처리방침", href: "/privacy" },
    ],
  },
];

/** 관리자에게만 마이페이지 메뉴 아래 "서비스 통계"를 보여 줍니다. 실제 권한은 DB(RLS)가 확인합니다. */
function menuFor(isAdmin: boolean): MenuGroup[] {
  if (!isAdmin) return MENU;
  return MENU.map((group) =>
    group.href === "/mypage"
      ? {
          ...group,
          match: (p: string) => group.match(p) || p.startsWith("/admin"),
          // 관리자는 이미 가입했으니 회원가입 대신 서비스 통계를 보여 줍니다.
          items: [
            ...group.items.filter((item) => item.href !== "/signup"),
            { label: "서비스 통계", href: "/admin/stats" },
          ],
        }
      : group,
  );
}

const HIDDEN_PREFIXES = ["/interview", "/auth"];
/** 이 너비보다 좁으면 밀어서 여는 메뉴를 씁니다 (Tailwind lg 기준). */
const NARROW_QUERY = "(max-width: 1023.98px)";
/** 이만큼(px) 이상 옆으로 밀어야 메뉴가 열리고 닫힙니다. */
const SWIPE_MIN = 60;

/** 입력 칸이나 가로로 스크롤되는 영역에서 시작한 손가락 움직임은 메뉴 열기로 보지 않습니다. */
function startsInScrollable(target: EventTarget | null): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== document.body; el = el.parentElement) {
    if (el.matches("input, textarea, select, [contenteditable='true'], [data-no-swipe]")) return true;
    const { overflowX } = getComputedStyle(el);
    if ((overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

export default function SiteHeader() {
  const pathname = usePathname();
  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;
  // 화면을 옮길 때마다 펼친 메뉴를 닫은 상태로 새로 시작합니다.
  return <HeaderBar key={pathname} pathname={pathname} />;
}

function HeaderBar({ pathname }: { pathname: string }) {
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { account } = useAccount();
  const isAdmin = account.status === "ready" && account.isAdmin;
  const menu = useMemo(() => menuFor(isAdmin), [isAdmin]);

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

  // 좁은 화면에서 왼쪽→오른쪽으로 밀면 메뉴를 열고, 열린 메뉴를 오른쪽→왼쪽으로 밀면 닫습니다.
  useEffect(() => {
    const narrow = window.matchMedia(NARROW_QUERY);
    let start: { x: number; y: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      start = e.touches.length === 1 && narrow.matches && !startsInScrollable(e.target) ? { x: touch.clientX, y: touch.clientY } : null;
    };
    const onEnd = (e: TouchEvent) => {
      if (!start) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      start = null;
      if (Math.abs(dx) < SWIPE_MIN || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      setMobileOpen(dx > 0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, []);

  // 메뉴가 열려 있는 동안 뒤 화면이 스크롤되지 않게 막습니다.
  useEffect(() => {
    if (!mobileOpen) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [mobileOpen]);

  const close = () => {
    setMegaOpen(false);
    setMobileOpen(false);
  };

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 text-slate-900 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95 dark:text-zinc-100"
        onMouseLeave={() => setMegaOpen(false)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMegaOpen(false);
        }}
      >
        <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 lg:gap-6 px-5 sm:px-8">
          <Link href="/" onClick={close} className="shrink-0 text-2xl font-black tracking-tight text-orange-600">
            take2
          </Link>

          {/* 넓은 화면 메뉴 */}
          <nav aria-label="주 메뉴" className="hidden h-full flex-1 justify-center lg:flex">
            <ul className="flex h-full" onMouseEnter={() => setMegaOpen(true)} onFocus={() => setMegaOpen(true)}>
              {menu.map((group) => {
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

          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            <MobileQrButton />
            <KakaoShareButton content={SITE_SHARE} variant="icon" />
            <span aria-hidden="true" className="h-5 w-px bg-stone-200 dark:bg-zinc-800" />
            <AuthButton />
          </div>

          {/* 좁은 화면: 메뉴 버튼 */}
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? "메뉴 닫기" : "메뉴 열기"}
            className="order-first grid h-10 w-10 place-items-center rounded-xl border border-stone-300 lg:hidden dark:border-zinc-700"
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

      </header>

      <MobileDrawer open={mobileOpen} pathname={pathname} menu={menu} onClose={close} />
    </>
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

/** 좁은 화면 메뉴. 왼쪽에서 밀려 나오고, 뒤의 어두운 부분을 누르면 닫힙니다. */
function MobileDrawer({
  open,
  pathname,
  menu,
  onClose,
}: {
  open: boolean;
  pathname: string;
  menu: MenuGroup[];
  onClose: () => void;
}) {
  return (
    <div className="lg:hidden" inert={!open}>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-50 bg-slate-900/40 transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="전체 메뉴"
        className={`fixed inset-y-0 left-0 z-50 flex w-[82%] max-w-sm flex-col bg-white shadow-2xl transition-transform duration-300 ease-out dark:bg-zinc-950 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-stone-200 px-5 dark:border-zinc-800">
          <span className="text-lg font-black tracking-tight text-orange-600">take2</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="메뉴 닫기"
            className="grid h-10 w-10 place-items-center rounded-xl border border-stone-300 dark:border-zinc-700"
          >
            <MenuIcon open />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-4 dark:border-zinc-800">
            <AuthButton />
          </div>
          <nav aria-label="전체 메뉴">
            {menu.map((group) => (
              <div key={group.label} className="border-b border-stone-100 py-4 last:border-b-0 dark:border-zinc-900">
                <Link
                  href={group.href}
                  onClick={onClose}
                  className={`text-base font-bold ${group.match(pathname) ? "text-orange-600" : ""}`}
                >
                  {group.label}
                </Link>
                <ul className="mt-2 space-y-1">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className="block py-1.5 text-[15px] text-slate-600 hover:text-orange-600 dark:text-zinc-300"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div className="mt-4">
            <KakaoShareButton content={SITE_SHARE} />
          </div>
          <p className="mt-6 text-xs text-zinc-400">화면을 왼쪽으로 밀어도 메뉴가 닫혀요.</p>
        </div>
      </div>
    </div>
  );
}

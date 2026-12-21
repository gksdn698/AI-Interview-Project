"use client";

// 커뮤니티 화면 공통 틀: 본문 폭, 보는 사람(회원·관리자) 정보.

import { useAccount } from "@/lib/use-account";
import type { AccountState } from "@/lib/account";
import type { PostViewer } from "@/lib/posts";

export function toViewer(account: AccountState): PostViewer {
  return account.status === "ready" ? { userId: account.userId, isAdmin: account.isAdmin } : null;
}

/** 게시판 화면에서 쓰는 계정 정보. viewer가 null이면 글을 쓸 수 없는 사람(비로그인·가입 미완료). */
export function useCommunityViewer() {
  const { account } = useAccount();
  return { account, viewer: toViewer(account), loading: account.status === "loading" };
}

export default function CommunityShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="w-full flex-1 bg-[#f3f0e9] px-5 py-7 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-4xl">
        {children}
      </div>
    </main>
  );
}

/** 관리자에게만 보이는 안내 띠. 일반 회원과 화면이 다르다는 것을 바로 알 수 있게 합니다. */
export function AdminBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl bg-[#1f2d3d] px-4 py-3 text-sm text-slate-200">
      <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-[11px] font-bold text-white">관리자 모드</span>
      {children}
    </div>
  );
}

export function CenterMessage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="mt-8 rounded-[2rem] border border-stone-200 bg-white p-8 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h1 className="text-lg font-bold">{title}</h1>
      {children && <div className="mt-4 text-sm text-zinc-500">{children}</div>}
    </section>
  );
}

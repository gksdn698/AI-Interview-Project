import Link from "next/link";
import AuthButton from "@/app/auth-button";
import HomeInterviewSetup from "@/app/home-interview-setup";

export default function Home() {
  return (
    <main className="min-h-screen w-full bg-[#f3f0e9] px-5 py-7 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="text-2xl font-black tracking-tight text-orange-600">
            take2
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/community"
              className="inline-flex h-9 items-center rounded-full px-3 text-xs font-semibold text-slate-700 hover:bg-white/70 dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              커뮤니티
            </Link>
            <span className="hidden items-center gap-2 rounded-full border border-stone-300 bg-white/70 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              면접 스튜디오
            </span>
            <AuthButton />
          </div>
        </header>

        <HomeInterviewSetup />

        <footer className="mt-6 flex flex-col items-center justify-between gap-3 text-sm text-zinc-500 sm:flex-row">
          <p>긴장해도 괜찮아요. 연습은 다시 시작할 수 있으니까요.</p>
          <Link href="/speech-test" className="font-semibold text-orange-700 underline underline-offset-4 dark:text-orange-300">
            마이크 먼저 점검하기
          </Link>
        </footer>
      </div>
    </main>
  );
}

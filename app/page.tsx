import Link from "next/link";
import HomeInterviewSetup from "@/app/home-interview-setup";

export default function Home() {
  return (
    <main className="w-full flex-1 bg-[#f3f0e9] px-5 py-7 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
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

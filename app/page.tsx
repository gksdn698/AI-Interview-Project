import Link from "next/link";
import InterviewStartForm from "@/app/interview-start-form";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10 sm:px-8 sm:py-16">
      <header className="flex items-center justify-between">
        <Link href="/" className="text-2xl font-black tracking-tight text-orange-600">
          take2
        </Link>
        <span className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-500">
          AI interview practice
        </span>
      </header>

      <section className="mt-10 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:mt-14 sm:p-10">
        <p className="text-sm font-semibold text-orange-600">면접 연습, 한 번 더</p>
        <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          오늘의 면접을
          <br />
          시작해 볼까요?
        </h1>
        <p className="mt-4 max-w-xl leading-7 text-zinc-600 dark:text-zinc-400">
          직무와 면접 유형을 고르고, 일반 면접이나 압박면접을 연습해 보세요.
        </p>

        <InterviewStartForm />
      </section>

      <p className="mt-6 text-center text-sm text-zinc-500">
        먼저 마이크를 점검하고 싶다면{" "}
        <Link href="/speech-test" className="font-semibold text-orange-600 underline underline-offset-4">
          음성 인식 테스트
        </Link>
      </p>
    </main>
  );
}

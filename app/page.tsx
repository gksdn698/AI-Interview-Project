import Link from "next/link";
import InterviewStartForm from "@/app/interview-start-form";
import InterviewerAvatar from "@/app/interview/interviewer-avatar";

export default function Home() {
  return (
    <main className="min-h-screen w-full bg-[#f3f0e9] px-5 py-7 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="text-2xl font-black tracking-tight text-orange-600">
            take2
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/70 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            면접 스튜디오
          </span>
        </header>

        <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(360px,0.92fr)]">
          <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#1f2d3d] px-6 py-7 text-white shadow-xl shadow-slate-900/10 sm:px-10 sm:py-10">
            <div
              aria-hidden="true"
              className="absolute -right-20 -top-24 h-72 w-72 rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/10"
            />

            <div className="relative">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-orange-200">
                <span>Take2 · Interview Room</span>
                <span className="h-1 w-1 rounded-full bg-orange-300" />
                <span>Session 01</span>
              </div>
              <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                면접장에 입장할
                <br />
                준비가 되셨나요?
              </h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-300 sm:text-base">
                직무와 면접 방식을 고르면 면접관이 질문을 시작합니다. 답변은 음성이나 타이핑으로 연습할 수 있어요.
              </p>

              <div className="relative mx-auto mt-8 h-44 max-w-[320px] overflow-hidden rounded-t-[9rem] border border-white/10 bg-gradient-to-b from-[#455b70] to-[#35495f] sm:mt-10">
                <div className="absolute left-5 top-6 h-16 w-11 rounded-sm border border-white/20 bg-white/10" />
                <div className="absolute right-5 top-6 h-16 w-11 rounded-sm border border-white/20 bg-white/10" />
                <div className="absolute left-1/2 top-5 h-28 w-28 -translate-x-1/2 rounded-full border border-white/20 bg-white/10 p-1.5">
                  <InterviewerAvatar speaking={false} listening={false} />
                </div>
                <div className="absolute inset-x-0 bottom-0 h-12 bg-[#25354a]" />
                <div className="absolute inset-x-8 bottom-4 h-6 rounded-[50%] bg-[#bd7956]" />
                <div className="absolute right-10 bottom-5 h-12 w-2 rounded-full bg-[#bd7956]" />
              </div>

              <div className="mt-7 flex flex-wrap gap-2 text-xs font-medium text-slate-200">
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5">준비된 질문</span>
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5">음성 · 타이핑 답변</span>
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5">AI 피드백</span>
              </div>
            </div>
          </section>

          <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">Before you enter</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight">면접 설정</h2>
              </div>
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-50 text-sm font-bold text-orange-700 dark:bg-orange-950 dark:text-orange-300">
                01
              </span>
            </div>
            <p className="mt-3 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              직무, 면접 유형, 진행 방식을 선택해 주세요.
            </p>

            <InterviewStartForm />
          </section>
        </div>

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

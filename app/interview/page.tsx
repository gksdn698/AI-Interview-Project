import { Suspense } from "react";
import Link from "next/link";
import InterviewSession from "./interview-session";
import {
  getQuestions,
  isInterviewMode,
  isInterviewRole,
  isInterviewType,
  type InterviewMode,
} from "@/lib/questions";

function SelectionMessage({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-12">
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
        <h1 className="text-xl font-bold">{children}</h1>
        <Link
          href="/"
          className="mt-5 inline-flex rounded-lg bg-orange-500 px-4 py-3 font-semibold text-white hover:bg-orange-600"
        >
          처음 화면으로
        </Link>
      </section>
    </main>
  );
}

async function InterviewContent({
  searchParams,
}: Pick<PageProps<"/interview">, "searchParams">) {
  const { role, type, mode, session } = await searchParams;

  const interviewMode: InterviewMode | undefined =
    mode === undefined ? "standard" : isInterviewMode(mode) ? mode : undefined;

  if (!isInterviewRole(role) || !isInterviewType(type) || !interviewMode) {
    return <SelectionMessage>직무와 면접 유형을 다시 선택해 주세요.</SelectionMessage>;
  }

  const questions = interviewMode === "standard" ? getQuestions(role, type) : [];
  if (interviewMode === "standard" && questions.length === 0) {
    return <SelectionMessage>선택한 조건에 맞는 질문이 아직 준비되지 않았어요.</SelectionMessage>;
  }

  return (
    <InterviewSession
      key={typeof session === "string" ? session : undefined}
      role={role}
      type={type}
      mode={interviewMode}
      questions={questions}
    />
  );
}

export default function InterviewPage({ searchParams }: PageProps<"/interview">) {
  return (
    <Suspense fallback={<SelectionMessage>선택한 질문을 불러오는 중이에요.</SelectionMessage>}>
      <InterviewContent searchParams={searchParams} />
    </Suspense>
  );
}

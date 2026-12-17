"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  PRESSURE_QUESTIONS_STORAGE_KEY,
  interviewTypes,
  isInterviewMode,
  isInterviewRole,
  isInterviewType,
  roles,
  type InterviewMode,
} from "@/lib/interview-options";
import { isGeneratedPressureQuestionSet } from "@/lib/pressure-questions";

const selectClass =
  "mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-orange-950";

export default function InterviewStartForm() {
  const router = useRouter();
  const [mode, setMode] = useState<InterviewMode>("standard");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [preparingQuestions, setPreparingQuestions] = useState(false);

  async function startInterview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (preparingQuestions) return;

    const formData = new FormData(event.currentTarget);
    const role = formData.get("role");
    const type = formData.get("type");
    if (!isInterviewRole(role) || !isInterviewType(type) || !isInterviewMode(mode)) {
      setErrorMessage("직무와 면접 정보를 다시 확인해 주세요.");
      return;
    }

    const params = new URLSearchParams({ role, type, mode });
    if (mode === "standard") {
      router.push(`/interview?${params.toString()}`);
      return;
    }

    setPreparingQuestions(true);
    try {
      const response = await fetch("/api/pressure-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, type }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        setErrorMessage("AI 질문 준비 서버가 올바른 응답을 주지 않았어요. 다시 시도해 주세요.");
        return;
      }

      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "AI 압박 질문을 준비하지 못했어요. 다시 시도해 주세요.";
        setErrorMessage(message);
        return;
      }

      if (!isGeneratedPressureQuestionSet(payload)) {
        setErrorMessage("AI가 올바른 형식의 압박 질문을 준비하지 못했어요. 다시 시도해 주세요.");
        return;
      }

      try {
        window.sessionStorage.setItem(PRESSURE_QUESTIONS_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        setErrorMessage("AI가 만든 질문을 현재 탭에 임시 저장할 수 없어요. 브라우저 설정을 확인해 주세요.");
        return;
      }

      router.push(`/interview?${params.toString()}`);
    } catch {
      setErrorMessage("압박 질문 준비 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setPreparingQuestions(false);
    }
  }

  return (
    <form onSubmit={startInterview} className="mt-8 grid gap-5">
      <label htmlFor="role" className="text-sm font-semibold">
        지원 직무
        <select id="role" name="role" defaultValue={roles[0].value} disabled={preparingQuestions} className={selectClass}>
          {roles.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>
      </label>

      <label htmlFor="type" className="text-sm font-semibold">
        면접 유형
        <select id="type" name="type" defaultValue={interviewTypes[0].value} disabled={preparingQuestions} className={selectClass}>
          {interviewTypes.map((interviewType) => (
            <option key={interviewType.value} value={interviewType.value}>
              {interviewType.label}
            </option>
          ))}
        </select>
      </label>

      <label htmlFor="mode" className="text-sm font-semibold">
        면접 모드
        <select
          id="mode"
          value={mode}
          disabled={preparingQuestions}
          onChange={(event) => {
            if (isInterviewMode(event.target.value)) setMode(event.target.value);
          }}
          className={selectClass}
        >
          <option value="standard">일반 면접</option>
          <option value="pressure">압박 면접 시뮬레이터</option>
        </select>
      </label>

      {mode === "pressure" && (
        <p className="text-sm leading-6 text-zinc-500">
          선택한 직무와 면접 유형에 맞춰 AI가 압박 질문 3개를 준비합니다. 직접 질문을 입력할 필요는 없어요.
        </p>
      )}

      {errorMessage && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={preparingQuestions}
        className="mt-2 h-14 rounded-xl bg-orange-500 px-6 text-base font-semibold text-white transition hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2"
      >
        {preparingQuestions
          ? "AI가 압박 질문을 준비 중…"
          : mode === "pressure"
            ? "AI 압박면접 시작하기"
            : "면접 시작하기"}
      </button>
    </form>
  );
}

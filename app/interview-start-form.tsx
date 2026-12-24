"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import {
  getPreparedPressureQuestionSet,
  isPressureQuestionSet,
} from "@/lib/pressure-questions";
import {
  PRESSURE_QUESTIONS_STORAGE_KEY,
  interviewTypes,
  isInterviewMode,
  isInterviewRole,
  isInterviewType,
  roles,
  type InterviewMode,
} from "@/lib/interview-options";
import { sendLog } from "@/lib/logger";

const selectClass =
  "mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-orange-950";

type InterviewStartFormProps = {
  mode: InterviewMode;
  onModeChange: (mode: InterviewMode) => void;
};

export default function InterviewStartForm({ mode, onModeChange }: InterviewStartFormProps) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // 시작 버튼을 여러 번 눌러 면접이 두 번 열리지 않게 막습니다.
  // 뒤로 가기로 돌아왔을 때 버튼이 계속 막혀 있지 않도록 잠시 뒤 풀어 줍니다.
  const [starting, setStarting] = useState(false);
  // 화면이 다시 그려지기 전에 연달아 눌러도 바로 막히도록 ref도 함께 씁니다.
  const startingRef = useRef(false);

  function startInterview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (startingRef.current) return;
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const role = formData.get("role");
    const type = formData.get("type");
    if (!isInterviewRole(role) || !isInterviewType(type) || !isInterviewMode(mode)) {
      setErrorMessage("직무와 면접 정보를 다시 확인해 주세요.");
      return;
    }

    const params = new URLSearchParams({
      role,
      type,
      mode,
      session: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
    });
    const go = () => {
      startingRef.current = true;
      setStarting(true);
      window.setTimeout(() => {
        startingRef.current = false;
        setStarting(false);
      }, 3000);
      sendLog({ event: "interview_start" });
      router.push(`/interview?${params.toString()}`);
    };
    if (mode === "standard") {
      go();
      return;
    }

    try {
      const questionSet = getPreparedPressureQuestionSet(role, type);
      if (!isPressureQuestionSet(questionSet)) {
        setErrorMessage("준비된 압박 질문을 불러오지 못했어요. 다시 시도해 주세요.");
        return;
      }

      window.sessionStorage.setItem(PRESSURE_QUESTIONS_STORAGE_KEY, JSON.stringify(questionSet));
      go();
    } catch {
      setErrorMessage("준비된 질문을 현재 탭에 임시 저장할 수 없어요. 브라우저 설정을 확인해 주세요.");
    }
  }

  return (
    <form onSubmit={startInterview} className="mt-8 grid gap-5">
      <label htmlFor="role" className="text-sm font-semibold">
        지원 직무
        <select id="role" name="role" defaultValue={roles[0].value} className={selectClass}>
          {roles.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>
      </label>

      <label htmlFor="type" className="text-sm font-semibold">
        면접 유형
        <select id="type" name="type" defaultValue={interviewTypes[0].value} className={selectClass}>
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
          onChange={(event) => {
            if (isInterviewMode(event.target.value)) onModeChange(event.target.value);
          }}
          className={selectClass}
        >
          <option value="standard">일반 면접</option>
          <option value="pressure">압박 면접 시뮬레이터</option>
        </select>
      </label>

      {mode === "pressure" && (
        <p className="text-sm leading-6 text-zinc-500">
          세 명의 면접관이 돌아가며 질문하는 3대1 압박면접입니다. 미리 준비된 질문 3개로 바로 시작해요.
        </p>
      )}

      {errorMessage && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={starting}
        className="mt-2 h-14 rounded-xl bg-orange-500 px-6 text-base font-semibold text-white transition hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
      >
        {starting ? "면접장으로 이동 중…" : mode === "pressure" ? "압박면접 시작하기" : "면접 시작하기"}
      </button>
    </form>
  );
}

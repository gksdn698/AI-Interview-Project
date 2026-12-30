"use client";

import { useEffect, useRef, useState } from "react";
import {
  checkCoachInput,
  CoachToolError,
  coachReportText,
  describeHistory,
  describeSpeech,
  runCoachAgent,
  type CoachAnswer,
  type CoachInput,
  type CoachResult,
  type CoachStep,
  type PastSession,
} from "@/lib/coach-agent";
import type { FeedbackResponse } from "@/lib/feedback";
import type { FollowUpRequest } from "@/lib/follow-up";
import type { InterviewMode, InterviewRole, InterviewType } from "@/lib/interview-options";
import { apiFailLevel, errorCodeOf, sendLog, startTimer, type LogEvent } from "@/lib/logger";
import { AI_FEEDBACK_UNAVAILABLE, isNetworkError, NETWORK_ERROR_MESSAGE, toUserMessage } from "@/lib/user-error";

/** 도구 한 번을 기다리는 최대 시간. 서버는 두 모델을 합쳐 15초 안에 끝냅니다. */
const TOOL_TIMEOUT_MS = 30_000;

const STEP_MARK: Record<CoachStep["status"], string> = { running: "…", done: "✓", skipped: "–", failed: "!" };

type CoachAgentPanelProps = {
  role: InterviewRole;
  type: InterviewType;
  mode: InterviewMode;
  /** 화면의 질문 순서 그대로. 빈 답변도 들어 있습니다. */
  answers: CoachAnswer[];
  existingFeedback: FeedbackResponse | null;
  history: CoachInput["history"];
  loadPastSession: (signal: AbortSignal) => Promise<PastSession | null>;
  /** 다른 AI 요청이 진행 중이면 시작하지 않습니다. */
  disabled: boolean;
  onRunningChange: (running: boolean) => void;
  onFeedback: (feedback: FeedbackResponse) => void;
};

async function postTool(path: string, body: unknown, signal: AbortSignal, event?: LogEvent): Promise<unknown> {
  if (isNetworkError(null)) throw new CoachToolError(NETWORK_ERROR_MESSAGE);
  const elapsedMs = startTimer();
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(TOOL_TIMEOUT_MS)]),
    });
  } catch (error) {
    if (event && !signal.aborted) {
      const errorCode = errorCodeOf(error);
      sendLog({ event, level: apiFailLevel(undefined, errorCode), durationMs: elapsedMs(), errorCode });
    }
    throw error;
  }
  const payload: unknown = await response.json().catch(() => undefined);
  const statusCode = response.status;
  if (!response.ok) {
    if (event) {
      sendLog({ event, level: apiFailLevel(statusCode), durationMs: elapsedMs(), statusCode, errorCode: `http_${statusCode}` });
    }
    const message = typeof payload === "object" && payload !== null && "error" in payload ? payload.error : null;
    // 502는 AI 응답 형식 오류라 한 번 더 부를 수 있습니다. 혼잡·한도 초과는 서버가 이미 대체 모델까지 써 본 결과입니다.
    throw new CoachToolError(toUserMessage(message, AI_FEEDBACK_UNAVAILABLE), statusCode === 502);
  }
  if (event) sendLog({ event, level: "info", durationMs: elapsedMs(), statusCode });
  return payload;
}

export default function CoachAgentPanel({
  role,
  type,
  mode,
  answers,
  existingFeedback,
  history,
  loadPastSession,
  disabled,
  onRunningChange,
  onFeedback,
}: CoachAgentPanelProps) {
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<CoachStep[]>([]);
  const [result, setResult] = useState<CoachResult | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  // state는 다음 렌더링에 바뀌므로, 연달아 누른 클릭은 ref로 막습니다.
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const inputProblem = checkCoachInput(answers.filter(({ answer }) => answer.trim()));

  async function run() {
    if (controller.current || disabled || inputProblem) return;
    const current = new AbortController();
    controller.current = current;
    setRunning(true);
    onRunningChange(true);
    setResult(null);
    setSteps([]);
    setCopyMessage(null);

    try {
      const outcome = await runCoachAgent(
        { answers, existingFeedback, history },
        {
          plan: (request, signal) => postTool("/api/coach-plan", request, signal),
          generateFeedback: (signal) =>
            postTool(
              "/api/feedback",
              {
                role,
                type,
                mode,
                items: answers
                  .filter(({ answer }) => answer.trim())
                  .map(({ questionId, question, answer, durationSec }) => ({
                    questionId,
                    question,
                    answer,
                    speechDurationSec: durationSec,
                  })),
              },
              signal,
              "ai_feedback",
            ),
          generateFollowUp: ({ question, answer }, signal) =>
            postTool(
              "/api/follow-up",
              { role, type, mode, question, answer } satisfies FollowUpRequest,
              signal,
              "ai_follow_up",
            ),
          compareHistory: loadPastSession,
        },
        { signal: current.signal, onSteps: setSteps },
      );
      setResult(outcome);
      if (outcome.feedback && !existingFeedback) onFeedback(outcome.feedback);
    } finally {
      controller.current = null;
      setRunning(false);
      onRunningChange(false);
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(coachReportText(result, answers));
      setCopyMessage("복사했어요.");
    } catch {
      setCopyMessage("복사하지 못했어요. 결과를 직접 선택해 복사해 주세요.");
    }
  }

  const numberOf = (questionId: string) => answers.findIndex((item) => item.questionId === questionId) + 1;

  return (
    <section
      aria-labelledby="coach-title"
      className="mt-5 rounded-xl border border-orange-200 p-4 text-sm leading-6 dark:border-orange-900"
    >
      <h2 id="coach-title" className="text-base font-bold">AI 코치</h2>
      <p className="mt-1 text-zinc-600 dark:text-zinc-300">
        가장 약한 답변 하나를 골라 다시 연습할 질문과 다음 행동을 제안해요. 실행하면 질문과 답변 텍스트가 Gemini API로 전송되며,
        무료 등급에서는 Google의 제품 개선에 사용될 수 있어요. 이미 받은 AI 피드백이 있으면 다시 보내지 않아요.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void run()}
          disabled={running || disabled || inputProblem !== null}
          className="rounded-lg bg-orange-600 px-4 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {running
            ? "AI 코치 실행 중…"
            : result && result.status !== "success"
              ? "다시 시도"
              : result
                ? "AI 코치 다시 실행"
                : "AI 코치 실행"}
        </button>
        {running && (
          <button
            type="button"
            onClick={() => controller.current?.abort()}
            className="rounded-lg border border-zinc-300 px-4 py-2.5 font-semibold dark:border-zinc-700"
          >
            취소
          </button>
        )}
      </div>
      {inputProblem && <p className="mt-2">{inputProblem}</p>}

      {steps.length > 0 && (
        <details open={running || undefined} className="mt-4 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
          <summary className="cursor-pointer font-semibold">진행 단계</summary>
          <ol aria-live="polite" className="mt-2 space-y-1">
            {steps.map((step, index) => (
              <li key={index} className="flex gap-2">
                <span aria-hidden="true" className="w-3 shrink-0 text-center font-bold text-orange-600">
                  {STEP_MARK[step.status]}
                </span>
                <span className="w-16 shrink-0 font-semibold">{step.phase}</span>
                <span className="min-w-0 break-words text-zinc-600 dark:text-zinc-300">{step.text}</span>
              </li>
            ))}
          </ol>
        </details>
      )}

      {result && (
        <div className="mt-4 space-y-3">
          {result.stopReason && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700 dark:bg-red-950 dark:text-red-300">
              {result.stopReason}
            </p>
          )}
          <p className="text-zinc-500">참고용 피드백이에요. 합격 여부나 점수는 판단하지 않아요.</p>

          {result.priority && (
            <div className="rounded-lg bg-orange-50 p-3 dark:bg-orange-950">
              <h3 className="font-bold">우선 보완할 답변: {numberOf(result.priority.answer.questionId)}번</h3>
              <p className="mt-1 font-semibold">{result.priority.answer.question}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-zinc-600 dark:text-zinc-300">
                내 답변: {result.priority.answer.answer}
              </p>
              <p className="mt-2">
                <span className="font-semibold">근거: </span>
                {result.priority.insufficient && "정보 부족 (10자 미만 답변). "}
                질문 적합도 {result.priority.feedback.relevance}. {result.priority.feedback.assessment}
              </p>
              <ul className="mt-1 list-inside list-disc">
                {result.priority.feedback.missingPoints.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            </div>
          )}
          {result.practiceQuestion && (
            <div className="rounded-lg bg-orange-50 p-3 dark:bg-orange-950">
              <h3 className="font-bold">
                재연습 질문{result.practiceQuestion.source === "original" && " (원래 질문)"}
              </h3>
              <p className="mt-1">{result.practiceQuestion.text}</p>
            </div>
          )}
          {result.nextAction && (
            <div className="rounded-lg bg-orange-50 p-3 dark:bg-orange-950">
              <h3 className="font-bold">다음 행동</h3>
              <p className="mt-1">{result.nextAction}</p>
            </div>
          )}
          {result.speech.length > 0 && (
            <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
              <h3 className="font-bold">말 습관</h3>
              <ul className="mt-1">
                {result.speech.map((habit) => (
                  <li key={habit.questionId}>
                    {numberOf(habit.questionId)}번: {describeSpeech(habit)}
                  </li>
                ))}
              </ul>
              {result.history && <p className="mt-2">{describeHistory(result.history)}</p>}
            </div>
          )}
          {result.notes.map((note, index) => (
            <p key={index} className="text-zinc-500">※ {note}</p>
          ))}
          {result.feedback && <p className="text-zinc-500">답변별 피드백은 아래 각 질문에 표시했어요.</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copy()}
              className="rounded-lg border border-zinc-300 px-4 py-2 font-semibold dark:border-zinc-700"
            >
              코칭 결과 복사
            </button>
            <span role="status">{copyMessage}</span>
          </div>
        </div>
      )}
    </section>
  );
}

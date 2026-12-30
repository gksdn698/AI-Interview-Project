"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CoachAgentPanel from "./coach-agent-panel";
import type { CoachAnswer, CoachInput, PastSession } from "@/lib/coach-agent";
import { countFillerWords, countSyllables, speedLabel, syllablesPerMinute } from "@/lib/analysis";
import type { FeedbackRequest, FeedbackResponse } from "@/lib/feedback";
import { isFeedbackResponse } from "@/lib/feedback";
import type { InterviewMode, InterviewQuestion, InterviewRole, InterviewType } from "@/lib/questions";
import { buildPracticeRecordPayload, hasAnyAnswer, type AnswerMode } from "@/lib/practice-records";
import { getSupabase } from "@/lib/supabase";
import { useAccount } from "@/lib/use-account";
import { AI_FEEDBACK_UNAVAILABLE, isNetworkError, NETWORK_ERROR_MESSAGE, toUserMessage } from "@/lib/user-error";
import { apiFailLevel, errorCodeOf, sendLog, startTimer } from "@/lib/logger";

type PracticeSaveStatus = "idle" | "saving" | "saved" | "error";

type InterviewReportProps = {
  role: InterviewRole;
  type: InterviewType;
  mode: InterviewMode;
  questions: InterviewQuestion[];
  answers: string[];
  answerModes: AnswerMode[];
  speechDurations: number[];
  onRestart: () => void;
};

function formatDuration(seconds: number) {
  return `${seconds.toFixed(1)}초`;
}

// 서버는 기본 모델(8초) → flash-lite(7초)로 시도하므로, 이 시간 안에 답이 없으면 화면에서 요청을 끊습니다.
const AI_FEEDBACK_CLIENT_TIMEOUT_MS = 30_000;
const AI_FEEDBACK_TIMEOUT = "AI 응답이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.";
const AI_FEEDBACK_LOADING = "AI가 답변을 분석하고 있어요";

export default function InterviewReport({
  role,
  type,
  mode,
  questions,
  answers,
  answerModes,
  speechDurations,
  onRestart,
}: InterviewReportProps) {
  const { account } = useAccount();
  const [feedback, setFeedback] = useState<FeedbackResponse | null>(null);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [coachRunning, setCoachRunning] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [practiceSaveStatus, setPracticeSaveStatus] = useState<PracticeSaveStatus>("idle");
  const [practiceSaveError, setPracticeSaveError] = useState<string | null>(null);
  const [feedbackSaveError, setFeedbackSaveError] = useState<string | null>(null);
  const saveStarted = useRef(false);
  const savedSessionId = useRef<string | null>(null);
  const feedbackRef = useRef<FeedbackResponse | null>(null);

  const requestItems = useMemo(
    () =>
      questions.flatMap((question, index) => {
        const answer = answers[index]?.trim() ?? "";
        if (!answer) return [];
        return [
          {
            questionId: question.id,
            question: question.text,
            answer,
            speechDurationSec: speechDurations[index] ?? 0,
          },
        ];
      }),
    [answers, questions, speechDurations],
  );
  const requestCharacterCount = requestItems.reduce(
    (total, item) => total + item.question.length + item.answer.length,
    0,
  );
  const requestTooLong =
    requestItems.some((item) => item.answer.length > 5000 || item.question.length > 500) ||
    requestCharacterCount > 20000;
  const feedbackByQuestion = useMemo(
    () => new Map(feedback?.items.map((item) => [item.questionId, item]) ?? []),
    [feedback],
  );

  const persistContent = useCallback(
    async (sessionId: string, response: FeedbackResponse | null) => {
      const supabase = getSupabase();
      if (!supabase) throw new Error("연습 기록 기능을 사용할 수 없어요.");

      const { error: summaryError } = await supabase
        .from("practice_sessions")
        .update({ ai_feedback_summary: response?.summary ?? null })
        .eq("id", sessionId);
      if (summaryError) throw summaryError;

      const updates = questions.flatMap((question, index) => {
        const answer = answers[index]?.trim() ?? "";
        if (!answer) return [];
        const itemFeedback =
          response?.items.find((item) => item.questionId === question.id) ?? null;
        return [
          supabase
            .from("practice_records")
            .update({
              question_text: question.text,
              answer_text: answer,
              feedback: itemFeedback,
            })
            .eq("session_id", sessionId)
            .eq("question_order", index + 1),
        ];
      });
      const results = await Promise.all(updates);
      const failed = results.find((result) => result.error);
      if (failed?.error) throw failed.error;
    },
    [answers, questions],
  );

  const answeredAny = hasAnyAnswer(answers);

  const savePracticeRecord = useCallback(async () => {
    if (saveStarted.current || !hasAnyAnswer(answers)) return;
    saveStarted.current = true;
    setPracticeSaveStatus("saving");
    setPracticeSaveError(null);
    const elapsedMs = startTimer();

    try {
      if (account.status !== "ready" || (!account.practiceSync && !account.practiceContent)) {
        saveStarted.current = false;
        setPracticeSaveStatus("idle");
        return;
      }

      const supabase = getSupabase();
      if (!supabase) throw new Error("저장 기능을 사용할 수 없어요. 환경 설정을 확인해 주세요.");

      if (savedSessionId.current) {
        if (account.practiceContent) {
          await persistContent(savedSessionId.current, feedbackRef.current);
        }
        setPracticeSaveStatus("saved");
        return;
      }

      const practiceRecordPayload = buildPracticeRecordPayload({
        role,
        type,
        mode,
        questions,
        answers,
        answerModes,
        speechDurations,
        includeMetrics: account.practiceSync,
        includeContent: account.practiceContent,
        feedback: account.practiceContent ? feedbackRef.current : null,
      });

      const { data, error } = await supabase
        .from("practice_sessions")
        .insert(practiceRecordPayload.session)
        .select("id")
        .single();
      if (error) throw error;
      if (!data || typeof data.id !== "string") {
        throw new Error("저장된 연습 기록을 확인하지 못했어요.");
      }

      const sessionId = data.id;
      savedSessionId.current = sessionId;
      if (practiceRecordPayload.records.length > 0) {
        const { error: recordsError } = await supabase.from("practice_records").insert(
          practiceRecordPayload.records.map((record) => ({
            ...record,
            session_id: sessionId,
          })),
        );
        if (recordsError) {
          const { error: cleanupError } = await supabase
            .from("practice_sessions")
            .delete()
            .eq("id", sessionId);
          savedSessionId.current = null;
          if (cleanupError) {
            throw new Error(
              "문항별 기록을 저장하지 못했고 연습 요약을 정리하지 못했어요. 마이페이지에서 해당 기록을 삭제해 주세요.",
            );
          }
          throw recordsError;
        }
      }

      if (account.practiceContent) {
        await persistContent(sessionId, feedbackRef.current);
      }
      setPracticeSaveStatus("saved");
      sendLog({ event: "practice_save", level: "info", durationMs: elapsedMs() });
    } catch (error) {
      sendLog({ event: "practice_save", level: "error", durationMs: elapsedMs(), errorCode: errorCodeOf(error) });
      saveStarted.current = false;
      setPracticeSaveError(toUserMessage(error, "연습 기록을 저장하지 못했어요. 잠시 후 다시 시도해 주세요."));
      setPracticeSaveStatus("error");
    }
  }, [
    account,
    answerModes,
    answers,
    mode,
    persistContent,
    questions,
    role,
    speechDurations,
    type,
  ]);

  async function retryFeedbackSave() {
    if (
      account.status !== "ready" ||
      !account.practiceContent ||
      !savedSessionId.current ||
      !feedbackRef.current
    ) {
      return;
    }
    try {
      await persistContent(savedSessionId.current, feedbackRef.current);
      setFeedbackSaveError(null);
    } catch (error) {
      setFeedbackSaveError(toUserMessage(error, "마이페이지에 저장하지 못했어요. 잠시 후 다시 시도해 주세요."));
    }
  }

  useEffect(() => {
    if (
      account.status !== "ready" ||
      (!account.practiceSync && !account.practiceContent) ||
      !answeredAny
    ) return;
    const timeoutId = window.setTimeout(() => {
      void savePracticeRecord();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [account, answeredAny, savePracticeRecord]);

  const practiceSaveDisplayStatus:
    | PracticeSaveStatus
    | "checking"
    | "consent-required"
    | "unavailable"
    | "no-answers" =
    !answeredAny
      ? "no-answers"
      : account.status === "loading"
      ? "checking"
      : account.status !== "ready"
        ? "unavailable"
        : !account.practiceSync && !account.practiceContent
          ? "consent-required"
          : practiceSaveStatus === "idle"
            ? "checking"
            : practiceSaveStatus;

  /** 받은 피드백을 화면에 표시하고, 답변 내용 저장에 동의했으면 기록에도 남깁니다. */
  async function applyFeedback(payload: FeedbackResponse) {
    feedbackRef.current = payload;
    setFeedback(payload);
    setFeedbackError(null);
    setFeedbackSaveError(null);
    if (account.status === "ready" && account.practiceContent && savedSessionId.current) {
      try {
        await persistContent(savedSessionId.current, payload);
      } catch {
        setFeedbackSaveError("피드백은 만들었지만 마이페이지에 저장하지 못했어요.");
      }
    }
  }

  const coachAnswers = useMemo<CoachAnswer[]>(
    () =>
      questions.map((question, index) => ({
        questionId: question.id,
        question: question.text,
        answer: answers[index]?.trim() ?? "",
        mode: answerModes[index] ?? "text",
        durationSec: speechDurations[index] ?? 0,
      })),
    [answerModes, answers, questions, speechDurations],
  );
  const coachHistory: CoachInput["history"] =
    account.status !== "ready"
      ? { available: false, reason: "로그인하지 않아 지난 연습과 비교하지 않았어요." }
      : !account.practiceSync
        ? { available: false, reason: "분석 수치 저장에 동의하지 않아 지난 연습과 비교하지 않았어요." }
        : !coachAnswers.some((item) => item.answer && item.mode === "voice")
          ? { available: false, reason: "이번에 음성 답변이 없어 지난 연습과 비교하지 않았어요." }
          : { available: true };

  /** AI 코치의 지난 기록 비교: 본인의 바로 전 음성 연습 요약 수치만 읽습니다 (RLS로 본인 행만 보임). */
  async function loadPastSession(signal: AbortSignal): Promise<PastSession | null> {
    const supabase = getSupabase();
    if (!supabase || account.status !== "ready" || !account.practiceSync) return null;
    if (saveStarted.current && !savedSessionId.current) {
      throw new Error("이번 기록을 저장하는 중이라 지난 연습과 비교하지 못했어요.");
    }
    let query = supabase
      .from("practice_sessions")
      .select("created_at, avg_speed_spm, total_filler_count, total_duration_sec")
      .eq("user_id", account.userId)
      .not("total_filler_count", "is", null)
      .order("created_at", { ascending: false })
      .limit(1);
    // 방금 자동 저장된 이번 연습은 비교 대상에서 뺍니다.
    if (savedSessionId.current) query = query.neq("id", savedSessionId.current);
    const { data, error } = await query.abortSignal(signal).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      createdAt: String(data.created_at),
      avgSpeedSpm: data.avg_speed_spm === null ? null : Number(data.avg_speed_spm),
      fillerCount: Number(data.total_filler_count),
      durationSec: Number(data.total_duration_sec ?? 0),
    };
  }

  async function requestFeedback() {
    if (requestItems.length === 0 || loadingFeedback || coachRunning) return;
    if (requestTooLong) {
      setFeedbackError("AI 분석에 보낼 답변이 너무 길어요. 답변당 5,000자, 전체 20,000자 이내로 줄여 주세요.");
      return;
    }

    if (isNetworkError(null)) {
      setFeedbackError(NETWORK_ERROR_MESSAGE);
      return;
    }

    setLoadingFeedback(true);
    setFeedbackError(null);
    const requestBody: FeedbackRequest = { role, type, mode, items: requestItems };
    const elapsedMs = startTimer();

    try {
      // 재시도는 서버가 맡습니다 (기본 모델 8초 → 실패 시 flash-lite 7초, 한 번만).
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(AI_FEEDBACK_CLIENT_TIMEOUT_MS),
      });
      const payload: unknown = await response.json().catch(() => undefined);

      if (!response.ok || !isFeedbackResponse(payload)) {
        // 서버가 이유별 한국어 안내(사용량 초과, 혼잡 등)를 주면 그대로 보여 줍니다.
        const serverMessage =
          typeof payload === "object" && payload !== null && "error" in payload ? payload.error : null;
        setFeedbackError(toUserMessage(serverMessage, AI_FEEDBACK_UNAVAILABLE));
        const errorCode = response.ok ? "invalid_response" : `http_${response.status}`;
        sendLog({ event: "ai_feedback", level: apiFailLevel(response.status), durationMs: elapsedMs(), statusCode: response.status, errorCode });
        return;
      }
      sendLog({ event: "ai_feedback", level: "info", durationMs: elapsedMs(), statusCode: response.status });

      await applyFeedback(payload);
    } catch (error) {
      const errorCode = errorCodeOf(error);
      sendLog({ event: "ai_feedback", level: apiFailLevel(undefined, errorCode), durationMs: elapsedMs(), errorCode });
      setFeedbackError(
        isNetworkError(error)
          ? NETWORK_ERROR_MESSAGE
          : error instanceof Error && error.name === "TimeoutError"
            ? AI_FEEDBACK_TIMEOUT
            : AI_FEEDBACK_UNAVAILABLE,
      );
    } finally {
      setLoadingFeedback(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
      <Link href="/" className="text-xl font-black tracking-tight text-orange-600">
        take2
      </Link>
      <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950 sm:p-8">
        <p className="text-sm font-semibold text-orange-600">
          {role} · {type} · {mode === "pressure" ? "압박면접" : "일반 면접"}
        </p>
        <h1 className="mt-2 text-3xl font-bold">연습 결과 리포트</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-500">
          AI 피드백은 참고용이며 합격 여부나 정답을 판단하지 않아요. 말 속도와 말버릇 후보도 답변 텍스트와 녹음 시간으로 계산한 참고 정보예요.
        </p>

        <div className="mt-6 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm leading-6 text-orange-950 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-100">
          <p>
            AI 피드백을 요청하면 질문과 답변 텍스트가 Gemini API로 전송됩니다. 오디오는 전송·저장하지 않아요. 답변 텍스트와 AI 피드백은 마이페이지에서 별도로 동의한 경우에만 저장하며, 무료 등급에서는 Google의 데이터 처리 정책에 따라 입력과 출력이 제품 개선에 사용될 수 있습니다.
          </p>
          <button
            type="button"
            onClick={requestFeedback}
            disabled={requestItems.length === 0 || requestTooLong || loadingFeedback || coachRunning}
            className="mt-3 rounded-lg bg-orange-600 px-4 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loadingFeedback
              ? `${AI_FEEDBACK_LOADING}…`
              : feedback || feedbackError ? "다시 분석하기" : "AI 피드백 받기"}
          </button>
          {requestItems.length === 0 && (
            <p className="mt-2">분석할 답변이 없어 AI 피드백을 요청할 수 없어요.</p>
          )}
          {requestTooLong && (
            <p className="mt-2">AI 분석은 답변당 5,000자, 전체 20,000자까지 지원합니다.</p>
          )}
        </div>

        <CoachAgentPanel
          role={role}
          type={type}
          mode={mode}
          answers={coachAnswers}
          existingFeedback={feedback}
          history={coachHistory}
          loadPastSession={loadPastSession}
          disabled={loadingFeedback}
          onRunningChange={setCoachRunning}
          onFeedback={(payload) => void applyFeedback(payload)}
        />

        <section className="mt-5 rounded-xl border border-zinc-200 p-4 text-sm leading-6 dark:border-zinc-800">
          {practiceSaveDisplayStatus === "no-answers" && (
            <p role="status">
              답변이 하나도 없어 이번 연습은 기록에 저장하지 않았어요. 답변을 입력하거나 말한 뒤 다시 연습해 주세요.{" "}
              <Link href="/" className="font-semibold text-orange-700 underline dark:text-orange-300">
                다시 연습하기
              </Link>
            </p>
          )}
          {practiceSaveDisplayStatus === "checking" && (
            <p role="status" className="text-zinc-500">연습 기록 설정을 확인하고 있어요…</p>
          )}
          {practiceSaveDisplayStatus === "saving" && (
            <p role="status" className="text-zinc-500">연습 기록을 저장하고 있어요. 음성 파일은 저장하지 않습니다…</p>
          )}
          {practiceSaveDisplayStatus === "saved" && (
            <p role="status">
              연습 기록을 저장했어요. 질문·답변·AI 피드백은 별도 동의한 경우에만 저장하며, 음성 파일은 저장하지 않습니다.{" "}
              <Link href="/mypage" className="font-semibold text-orange-700 underline dark:text-orange-300">
                마이페이지에서 기록 보기
              </Link>
            </p>
          )}
          {practiceSaveDisplayStatus === "consent-required" && (
            <p>
              연습 기록 저장이 꺼져 있어 이번 기록은 저장하지 않았어요.{" "}
              <Link href="/mypage" className="font-semibold text-orange-700 underline dark:text-orange-300">
                마이페이지에서 저장 켜기
              </Link>
            </p>
          )}
          {practiceSaveDisplayStatus === "unavailable" && (
            <p>
              로그인하고 연습 기록 저장에 동의하면 다음 연습부터 기록을 볼 수 있어요.{" "}
              <Link href="/" className="font-semibold text-orange-700 underline dark:text-orange-300">
                로그인하기
              </Link>
            </p>
          )}
          {practiceSaveDisplayStatus === "error" && (
            <div role="alert" className="text-red-700 dark:text-red-300">
              <p>{practiceSaveError}</p>
              <button
                type="button"
                onClick={() => void savePracticeRecord()}
                className="mt-2 font-semibold underline"
              >
                다시 저장하기
              </button>
            </div>
          )}
        </section>

        {feedbackSaveError && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {feedbackSaveError}
            <button type="button" onClick={() => void retryFeedbackSave()} className="ml-2 font-semibold underline">
              저장 다시 시도
            </button>
          </p>
        )}

        {loadingFeedback && (
          <p role="status" aria-live="polite" className="mt-4 rounded-lg bg-zinc-100 p-3 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
            {AI_FEEDBACK_LOADING}. 잠시만 기다려 주세요.
          </p>
        )}

        {feedbackError && !loadingFeedback && (
          <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            <p>{feedbackError}</p>
            {feedbackError === AI_FEEDBACK_UNAVAILABLE && (
              <>
                <p className="mt-1">아래 말버릇·말 속도 리포트는 그대로 볼 수 있어요.</p>
                <button
                  type="button"
                  onClick={requestFeedback}
                  className="mt-2 rounded-lg border border-red-300 bg-white px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-transparent dark:text-red-200 dark:hover:bg-red-900"
                >
                  다시 분석하기
                </button>
              </>
            )}
          </div>
        )}

        {feedback && (
          <section className="mt-6 rounded-xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-900 dark:bg-orange-950">
            <h2 className="font-bold">이번 연습 AI 요약</h2>
            <p className="mt-2 text-sm leading-6">{feedback.summary}</p>
          </section>
        )}

        <ol className="mt-6 space-y-5">
          {questions.map((question, index) => {
            const answer = answers[index]?.trim() ?? "";
            const duration = speechDurations[index] ?? 0;
            const syllablesPerMin = syllablesPerMinute(answer, duration);
            const fillerCounts = countFillerWords(answer);
            const foundFillers = Object.entries(fillerCounts)
              .filter(([, count]) => count > 0)
              .map(([word, count]) => `${word} ${count}회`);
            const questionFeedback = feedbackByQuestion.get(question.id);

            return (
              <li key={question.id} className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900 sm:p-5">
                <h2 className="font-semibold leading-6">
                  <span className="mr-2 text-orange-600">{index + 1}.</span>
                  {"followUpOf" in question && question.followUpOf ? (
                    <span className="mr-2 rounded-full bg-orange-500 px-2 py-0.5 align-middle text-[11px] font-bold text-white">
                      AI 꼬리질문
                    </span>
                  ) : null}
                  {question.text}
                </h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                  {answer || "작성한 답변이 없습니다."}
                </p>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-zinc-500">글자 수</dt>
                    <dd className="mt-1 font-semibold">{countSyllables(answer)}음절</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">녹음 시간</dt>
                    <dd className="mt-1 font-semibold">{duration > 0 ? formatDuration(duration) : "측정 안 됨"}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">말 속도</dt>
                    <dd className="mt-1 font-semibold">
                      {syllablesPerMin === null
                        ? "음성 답변에서 계산"
                        : `${syllablesPerMin}음절/분 · ${speedLabel(syllablesPerMin)}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">말버릇 후보</dt>
                    <dd className="mt-1 font-semibold">
                      {foundFillers.length
                        ? foundFillers.join(", ")
                        : "텍스트에서 발견되지 않음"}
                    </dd>
                  </div>
                </dl>

                {questionFeedback && (
                  <section className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-700">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">AI 피드백</h3>
                      <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-800 dark:bg-orange-900 dark:text-orange-100">
                        질문 적합도: {questionFeedback.relevance}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6">{questionFeedback.assessment}</p>
                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                      <div>
                        <h4 className="text-sm font-semibold">좋았던 점</h4>
                        <ul className="mt-1 list-inside list-disc space-y-1 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                          {questionFeedback.strengths.map((point, pointIndex) => (
                            <li key={pointIndex}>{point}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold">보완하면 좋은 점</h4>
                        <ul className="mt-1 list-inside list-disc space-y-1 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                          {questionFeedback.missingPoints.map((point, pointIndex) => (
                            <li key={pointIndex}>{point}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <p className="mt-3 rounded-lg bg-white p-3 text-sm leading-6 dark:bg-zinc-950">
                      <span className="font-semibold">말버릇 개선점: </span>
                      {questionFeedback.fillerWordAdvice}
                    </p>
                    <p className="mt-3 rounded-lg bg-white p-3 text-sm leading-6 dark:bg-zinc-950">
                      <span className="font-semibold">다음 답변에 적용하기: </span>
                      {questionFeedback.nextStep}
                    </p>
                    <div className="mt-3 rounded-lg bg-white p-3 text-sm leading-6 dark:bg-zinc-950">
                      <h4 className="font-semibold">고쳐 쓴 예시 답변</h4>
                      <p className="mt-1 whitespace-pre-wrap">{questionFeedback.rewrittenAnswer}</p>
                    </div>
                  </section>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onRestart}
            className="rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600"
          >
            다시 연습하기
          </button>
          <Link
            href="/"
            className="rounded-xl border border-zinc-300 px-5 py-3 text-center font-semibold dark:border-zinc-700"
          >
            처음 화면으로
          </Link>
        </div>
      </section>
    </main>
  );
}

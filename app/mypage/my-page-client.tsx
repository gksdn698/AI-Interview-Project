"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  setPracticeContentConsent,
  setPracticeSyncConsent,
} from "@/lib/account";
import { isQuestionFeedback, type QuestionFeedback } from "@/lib/feedback";
import { interviewTypes, roles, type InterviewMode, type InterviewRole, type InterviewType } from "@/lib/interview-options";
import { getSupabase } from "@/lib/supabase";
import { useAccount } from "@/lib/use-account";
import WithdrawSection from "@/app/mypage/withdraw-section";
import { toUserMessage } from "@/lib/user-error";
import { errorCodeOf, sendLog } from "@/lib/logger";

type SavedPracticeRecord = {
  sessionId: string;
  questionOrder: number;
  answerMode: "voice" | "text";
  questionText: string | null;
  answerText: string | null;
  feedback: QuestionFeedback | null;
  speedSpm: number | null;
  fillerTotal: number | null;
  durationSec: number | null;
};

type SavedPracticeSession = {
  id: string;
  role: InterviewRole;
  type: InterviewType;
  mode: InterviewMode;
  questionCount: number;
  avgSpeedSpm: number | null;
  totalFillerCount: number | null;
  totalDurationSec: number | null;
  feedbackSummary: string | null;
  createdAt: string;
  records: SavedPracticeRecord[];
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`저장된 연습 기록의 ${field} 값이 올바르지 않아요.`);
  }
  return value;
}

function readNullableNumber(value: unknown, field: string): number | null {
  return value === null ? null : readNumber(value, field);
}

function parseSessions(value: unknown): Omit<SavedPracticeSession, "records">[] {
  if (!Array.isArray(value)) throw new Error("연습 기록 응답 형식이 올바르지 않아요.");

  return value.map((entry) => {
    if (!isObject(entry)) throw new Error("연습 기록 항목을 읽지 못했어요.");
    if (
      typeof entry.id !== "string" ||
      typeof entry.role !== "string" ||
      typeof entry.interview_type !== "string" ||
      typeof entry.mode !== "string" ||
      typeof entry.created_at !== "string" ||
      (entry.ai_feedback_summary !== null && typeof entry.ai_feedback_summary !== "string")
    ) {
      throw new Error("연습 기록 항목에 필요한 정보가 없어요.");
    }

    const role = roles.find((item) => item.value === entry.role)?.value;
    const type = interviewTypes.find((item) => item.value === entry.interview_type)?.value;
    if (!role || !type || (entry.mode !== "standard" && entry.mode !== "pressure")) {
      throw new Error("연습 기록의 면접 정보가 올바르지 않아요.");
    }

    return {
      id: entry.id,
      role,
      type,
      mode: entry.mode,
      questionCount: readNumber(entry.question_count, "질문 수"),
      avgSpeedSpm: readNullableNumber(entry.avg_speed_spm, "평균 말 속도"),
      totalFillerCount: readNullableNumber(entry.total_filler_count, "말버릇 횟수"),
      totalDurationSec: readNullableNumber(entry.total_duration_sec, "답변 시간"),
      feedbackSummary: entry.ai_feedback_summary,
      createdAt: entry.created_at,
    };
  });
}

function parseRecords(value: unknown): SavedPracticeRecord[] {
  if (!Array.isArray(value)) throw new Error("문항 기록 응답 형식이 올바르지 않아요.");

  return value.map((entry) => {
    if (!isObject(entry)) throw new Error("문항 기록 항목을 읽지 못했어요.");
    if (
      typeof entry.session_id !== "string" ||
      (entry.answer_mode !== "voice" && entry.answer_mode !== "text")
    ) {
      throw new Error("문항 기록 항목에 필요한 정보가 없어요.");
    }
    if (
      (entry.question_text !== null && typeof entry.question_text !== "string") ||
      (entry.answer_text !== null && typeof entry.answer_text !== "string") ||
      (entry.feedback !== null && !isQuestionFeedback(entry.feedback))
    ) {
      throw new Error("문항의 질문·답변·피드백 기록 형식이 올바르지 않아요.");
    }

    return {
      sessionId: entry.session_id,
      questionOrder: readNumber(entry.question_order, "문항 순서"),
      answerMode: entry.answer_mode,
      questionText: entry.question_text,
      answerText: entry.answer_text,
      feedback: entry.feedback,
      speedSpm: readNullableNumber(entry.speed_spm, "말 속도"),
      fillerTotal: readNullableNumber(entry.filler_total, "말버릇 횟수"),
      durationSec: readNullableNumber(entry.duration_sec, "답변 시간"),
    };
  });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
  }).format(new Date(value));
}

function formatDuration(value: number | null) {
  if (value === null) return "측정 안 됨";
  const totalSeconds = Math.round(value);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes ? `${minutes}분 ${seconds}초` : `${seconds}초`;
}

function formatNullable(value: number | null, suffix: string) {
  return value === null ? "측정 안 됨" : `${value}${suffix}`;
}

export default function MyPageClient() {
  const { account, refresh } = useAccount();
  // 탈퇴를 마친 뒤 로그아웃 상태가 되면 완료 안내를 보여 줍니다. 다시 로그인하면 사라집니다.
  const [withdrawn, setWithdrawn] = useState(false);
  const [sessions, setSessions] = useState<SavedPracticeSession[]>([]);
  const [sessionsUserId, setSessionsUserId] = useState<string | null>(null);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [recordsErrorUserId, setRecordsErrorUserId] = useState<string | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [consentBusy, setConsentBusy] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const userId = account.status === "ready" ? account.userId : null;
  const practiceSync = account.status === "ready" && account.practiceSync;
  const practiceContent = account.status === "ready" && account.practiceContent;
  const hasHistoryConsent = practiceSync || practiceContent;
  const visibleSessions = sessionsUserId === userId ? sessions : [];
  const loadingRecords =
    hasHistoryConsent && userId !== null && sessionsUserId !== userId && recordsErrorUserId !== userId;

  useEffect(() => {
    if (!userId || !hasHistoryConsent) return;

    let active = true;

    async function loadRecords() {
      const supabase = getSupabase();
      if (!supabase) throw new Error("연습 기록 기능을 사용할 수 없어요.");

      const { data: sessionData, error: sessionError } = await supabase
        .from("practice_sessions")
        .select(
          "id, role, interview_type, mode, question_count, avg_speed_spm, total_filler_count, total_duration_sec, ai_feedback_summary, created_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (sessionError) throw sessionError;

      const parsedSessions = parseSessions(sessionData);
      if (parsedSessions.length === 0) {
        if (active) {
          setSessions([]);
          setSessionsUserId(userId);
          setRecordsError(null);
          setRecordsErrorUserId(null);
        }
        return;
      }

      const sessionIds = parsedSessions.map((session) => session.id);
      const { data: recordData, error: recordError } = await supabase
        .from("practice_records")
        .select("session_id, question_order, answer_mode, question_text, answer_text, feedback, speed_spm, filler_total, duration_sec")
        .eq("user_id", userId)
        .in("session_id", sessionIds)
        .order("question_order", { ascending: true });
      if (recordError) throw recordError;

      const records = parseRecords(recordData);
      const recordsBySession = new Map<string, SavedPracticeRecord[]>();
      for (const record of records) {
        const group = recordsBySession.get(record.sessionId) ?? [];
        group.push(record);
        recordsBySession.set(record.sessionId, group);
      }

      if (active) {
        setSessions(
          parsedSessions.map((session) => ({
            ...session,
            records: recordsBySession.get(session.id) ?? [],
          })),
        );
        setSessionsUserId(userId);
        setRecordsError(null);
        setRecordsErrorUserId(null);
      }
    }

    void loadRecords()
      .catch((error: unknown) => {
        sendLog({ event: "data_load", level: "error", errorCode: errorCodeOf(error) });
        if (active) {
          setSessionsUserId(null);
          setRecordsErrorUserId(userId);
          setRecordsError(
            toUserMessage(error, "연습 기록을 불러오지 못했어요. 다시 시도해 주세요."),
          );
        }
      });

    return () => {
      active = false;
    };
  }, [hasHistoryConsent, reloadKey, userId]);

  async function handleConsentChange(
    purpose: "practice_sync" | "practice_content",
    enabled: boolean,
  ) {
    setConsentError(null);
    const confirmation =
      purpose === "practice_sync"
        ? "분석 수치 저장을 끄면 저장된 분석 수치가 삭제됩니다. 질문·답변 저장 동의가 켜져 있으면 텍스트 기록은 남습니다. 계속할까요?"
        : "질문·답변 텍스트와 AI 피드백을 삭제할까요? 분석 수치 저장 동의가 켜져 있으면 분석 수치는 남습니다.";
    if (!enabled && !window.confirm(confirmation)) {
      return;
    }

    setConsentBusy(true);
    setRecordsError(null);
    setRecordsErrorUserId(null);
    setSessionsUserId(null);
    try {
      if (purpose === "practice_sync") {
        await setPracticeSyncConsent(enabled);
      } else {
        await setPracticeContentConsent(enabled);
      }
      if (!enabled && !(purpose === "practice_sync" ? practiceContent : practiceSync)) {
        setSessions([]);
      }
      await refresh();
      setReloadKey((key) => key + 1);
    } catch (error) {
      if (userId && hasHistoryConsent) setSessionsUserId(userId);
      setConsentError(
        toUserMessage(error, "연습 기록 설정을 바꾸지 못했어요. 다시 시도해 주세요."),
      );
    } finally {
      setConsentBusy(false);
    }
  }

  async function deleteSession(sessionId: string) {
    if (!window.confirm("이 면접 기록을 삭제할까요? 삭제하면 다시 복구할 수 없어요.")) return;

    setDeletingSessionId(sessionId);
    setRecordsError(null);
    setRecordsErrorUserId(null);
    try {
      const supabase = getSupabase();
      if (!supabase) throw new Error("연습 기록 기능을 사용할 수 없어요.");

      const { error } = await supabase.from("practice_sessions").delete().eq("id", sessionId);
      if (error) throw error;
      setSessions((current) => current.filter((session) => session.id !== sessionId));
    } catch (error) {
      setRecordsError(
        toUserMessage(error, "면접 기록을 삭제하지 못했어요. 다시 시도해 주세요."),
      );
    } finally {
      setDeletingSessionId(null);
    }
  }

  const displayedVoiceRecords = visibleSessions
    .flatMap((session) => session.records)
    .filter((record) => record.answerMode === "voice");
  const measuredSpeeds = displayedVoiceRecords.flatMap((record) =>
    record.speedSpm === null ? [] : [record.speedSpm],
  );
  const averageSpeed = measuredSpeeds.length
    ? Math.round(measuredSpeeds.reduce((sum, speed) => sum + speed, 0) / measuredSpeeds.length)
    : null;
  const totalFillerCount = visibleSessions.reduce(
    (sum, session) => sum + (session.totalFillerCount ?? 0),
    0,
  );
  const hasFillerMetrics =
    practiceSync && visibleSessions.some((session) => session.totalFillerCount !== null);
  const trendSessions = visibleSessions.slice(0, 8).reverse();
  const speedTrend = trendSessions.flatMap((session) =>
    session.avgSpeedSpm === null
      ? []
      : [{ label: formatTrendDate(session.createdAt), value: session.avgSpeedSpm }],
  );
  const fillerTrend = trendSessions.flatMap((session) =>
    session.totalFillerCount === null
      ? []
      : [{ label: formatTrendDate(session.createdAt), value: session.totalFillerCount }],
  );

  if (withdrawn && account.status !== "ready" && account.status !== "needs-onboarding") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12">
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <h1 className="text-2xl font-bold">탈퇴가 완료됐어요</h1>
          <p className="mt-3 text-sm leading-6 text-zinc-500">
            계정과 저장된 기록을 모두 지웠어요. 그동안 take2를 써 주셔서 고마워요. 면접 연습은 로그인 없이 계속 쓸 수 있어요.
          </p>
          <Link href="/" className="mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white">
            첫 화면으로
          </Link>
        </section>
      </main>
    );
  }

  if (account.status === "loading") {
    return <main className="flex flex-1 items-center justify-center p-6 text-zinc-500">계정 정보를 불러오는 중…</main>;
  }

  if (account.status === "disabled" || account.status === "signed-out") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12">
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <h1 className="text-2xl font-bold">마이페이지</h1>
          <p className="mt-3 text-sm leading-6 text-zinc-500">저장한 연습 기록을 보려면 먼저 구글로 로그인해 주세요.</p>
          <Link href="/" className="mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white">
            첫 화면에서 로그인하기
          </Link>
        </section>
      </main>
    );
  }

  if (account.status === "needs-onboarding") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12">
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <h1 className="text-2xl font-bold">가입을 마무리해 주세요</h1>
          <p className="mt-3 text-sm text-zinc-500">마이페이지를 사용하려면 닉네임과 필수 동의를 먼저 완료해 주세요.</p>
          <Link href="/onboarding" className="mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white">
            가입 마무리하기
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">마이페이지</h1>
          <p className="mt-2 text-sm text-zinc-500">{account.nickname}님의 면접 연습 기록</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {account.isAdmin && (
            <Link href="/admin/stats" className="rounded-xl bg-[#1f2d3d] px-4 py-2 text-sm font-semibold text-orange-200 hover:bg-[#2a3b4f]">
              서비스 통계
            </Link>
          )}
          <Link href="/" className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold dark:border-zinc-700">
            면접 연습하기
          </Link>
        </div>
      </header>

      <section className="mt-7 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <h2 className="font-bold">연습 기록 저장 설정</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-500">
          두 항목은 각각 선택할 수 있어요. 음성 파일은 저장하지 않으며, 저장한 기록은 1년 후 자동 삭제돼요.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <ConsentToggle
            title="분석 수치 저장"
            description="면접 유형, 말 속도, 말버릇, 답변 시간을 저장해 진행 추이를 보여줘요."
            checked={practiceSync}
            disabled={consentBusy}
            busy={consentBusy}
            onChange={(enabled) => void handleConsentChange("practice_sync", enabled)}
          />
          <ConsentToggle
            title="질문·답변·AI 피드백 저장"
            description="질문과 답변 텍스트, AI 요약과 문항별 피드백을 다시 볼 수 있어요."
            checked={practiceContent}
            disabled={consentBusy}
            busy={consentBusy}
            onChange={(enabled) => void handleConsentChange("practice_content", enabled)}
          />
        </div>
        {consentError && (
          <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{consentError}</p>
        )}
        <p className="mt-3 text-xs leading-5 text-zinc-500">
          분석 수치 동의를 끄면 수치만 삭제되고, 내용 저장 동의를 끄면 질문·답변·AI 피드백이 삭제돼요. 각 동의는 언제든 철회할 수 있습니다.
        </p>
      </section>

      {hasHistoryConsent && (
        <section className="mt-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">내 연습 기록</h2>
              <p className="mt-1 text-sm text-zinc-500">최근 기록 최대 50회를 보여줍니다.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setRecordsError(null);
                setRecordsErrorUserId(null);
                setSessionsUserId(null);
                setReloadKey((key) => key + 1);
              }}
              disabled={loadingRecords}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold disabled:opacity-50 dark:border-zinc-700"
            >
              새로고침
            </button>
          </div>

          {loadingRecords && <p role="status" className="mt-5 text-sm text-zinc-500">연습 기록을 불러오는 중…</p>}
          {recordsError && (
            <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {recordsError}
            </p>
          )}

          {!loadingRecords && !recordsError && visibleSessions.length === 0 && (
            <div className="mt-5 rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
              <p className="font-semibold">아직 저장된 연습 기록이 없어요.</p>
              <p className="mt-2 text-sm text-zinc-500">동의한 항목이 다음 연습부터 여기에 쌓여요.</p>
              <Link href="/" className="mt-4 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white">
                첫 연습 시작하기
              </Link>
            </div>
          )}

          {visibleSessions.length > 0 && (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <StatCard label="불러온 면접" value={`${visibleSessions.length}회`} />
                <StatCard
                  label="음성 답변 평균 말 속도"
                  value={practiceSync ? formatNullable(averageSpeed, "음절/분") : "분석 수치 저장 꺼짐"}
                />
                <StatCard
                  label="누적 말버릇"
                  value={
                    !practiceSync
                      ? "분석 수치 저장 꺼짐"
                      : hasFillerMetrics
                        ? `${totalFillerCount}회`
                        : "음성 기록 없음"
                  }
                />
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                말 속도와 말버릇은 음성 답변에서만 집계돼요. 타이핑 답변은 결과 화면에서만 말버릇 후보를 보여드려요.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <TrendChart
                  title="최근 말 속도 변화"
                  unit="음절/분"
                  points={speedTrend}
                  emptyMessage={
                    practiceSync
                      ? "음성 답변 기록이 쌓이면 말 속도 추이를 보여드려요."
                      : "분석 수치 저장에 동의하면 말 속도 추이를 볼 수 있어요."
                  }
                />
                <TrendChart
                  title="최근 말버릇 변화"
                  unit="회"
                  points={fillerTrend}
                  emptyMessage={
                    practiceSync
                      ? "음성 답변 기록이 쌓이면 말버릇 변화를 보여드려요."
                      : "분석 수치 저장에 동의하면 말버릇 변화를 볼 수 있어요."
                  }
                />
              </div>

              <ol className="mt-5 space-y-4">
                {visibleSessions.map((session) => (
                  <li key={session.id} className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-orange-700 dark:text-orange-300">
                          {roles.find((role) => role.value === session.role)?.label ?? session.role}
                          {" · "}
                          {interviewTypes.find((type) => type.value === session.type)?.label ?? session.type}
                          {" · "}
                          {session.mode === "pressure" ? "압박 면접" : "일반 면접"}
                        </p>
                        <h3 className="mt-1 font-bold">{formatDate(session.createdAt)}</h3>
                        <p className="mt-1 text-sm text-zinc-500">
                          {session.questionCount}개 질문 · {session.records.length}개 답변 기록
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteSession(session.id)}
                        disabled={deletingSessionId === session.id}
                        className="rounded-lg px-3 py-2 text-sm font-semibold text-zinc-500 underline disabled:opacity-50"
                      >
                        {deletingSessionId === session.id ? "삭제 중…" : "기록 삭제"}
                      </button>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-zinc-50 p-4 text-sm dark:bg-zinc-900 sm:grid-cols-4">
                      <Metric label="평균 말 속도" value={formatNullable(session.avgSpeedSpm, "음절/분")} />
                      <Metric
                        label="말버릇"
                        value={
                          !practiceSync
                            ? "저장 동의 꺼짐"
                            : session.totalFillerCount === null
                              ? "음성 답변 없음"
                              : `${session.totalFillerCount}회`
                        }
                      />
                      <Metric label="음성 답변 시간" value={formatDuration(session.totalDurationSec)} />
                      <Metric label="답변 기록" value={`${session.records.length}개`} />
                    </dl>

                    {session.feedbackSummary && (
                      <section className="mt-4 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm leading-6 dark:border-orange-900 dark:bg-orange-950">
                        <h4 className="font-bold">AI 피드백 요약</h4>
                        <p className="mt-1">{session.feedbackSummary}</p>
                      </section>
                    )}

                    {session.records.length > 0 && (
                      <details className="mt-4">
                        <summary className="cursor-pointer text-sm font-semibold">질문·답변·문항별 분석 보기</summary>
                        <ol className="mt-3 space-y-2">
                          {session.records.map((record) => (
                            <li key={`${record.sessionId}-${record.questionOrder}`} className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
                              <p className="font-semibold">
                                문항 {record.questionOrder} · {record.answerMode === "voice" ? "음성 답변" : "타이핑 답변"}
                              </p>
                              <p className="mt-1 text-zinc-500">
                                말 속도 {formatNullable(record.speedSpm, "음절/분")} · 말버릇{" "}
                                {record.fillerTotal === null ? "측정 안 됨" : `${record.fillerTotal}회`} · 답변 시간{" "}
                                {formatDuration(record.durationSec)}
                              </p>
                              {record.questionText && (
                                <div className="mt-4">
                                  <p className="font-semibold">질문</p>
                                  <p className="mt-1 whitespace-pre-wrap leading-6">{record.questionText}</p>
                                </div>
                              )}
                              {record.answerText && (
                                <div className="mt-3">
                                  <p className="font-semibold">내 답변</p>
                                  <p className="mt-1 whitespace-pre-wrap leading-6">{record.answerText}</p>
                                </div>
                              )}
                              {record.feedback && (
                                <div className="mt-4 space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-700">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-semibold">AI 피드백</p>
                                    <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800 dark:bg-orange-900 dark:text-orange-100">
                                      적합도 {record.feedback.relevance}
                                    </span>
                                  </div>
                                  <p className="leading-6">{record.feedback.assessment}</p>
                                  <FeedbackList label="좋았던 점" items={record.feedback.strengths} />
                                  <FeedbackList label="보완할 점" items={record.feedback.missingPoints} />
                                  <p className="leading-6">
                                    <b>다음 연습:</b> {record.feedback.nextStep}
                                  </p>
                                  <details>
                                    <summary className="cursor-pointer font-semibold">고쳐 쓴 예시 답변</summary>
                                    <p className="mt-2 whitespace-pre-wrap leading-6">
                                      {record.feedback.rewrittenAnswer}
                                    </p>
                                  </details>
                                </div>
                              )}
                              {!record.questionText && !record.answerText && !record.feedback && (
                                <p className="mt-3 text-xs text-zinc-500">
                                  질문·답변 내용은 내용 저장에 동의한 뒤 진행한 연습부터 표시돼요.
                                </p>
                              )}
                            </li>
                          ))}
                        </ol>
                      </details>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}

      <WithdrawSection
        isAdmin={account.isAdmin}
        onWithdrawn={() => {
          setWithdrawn(true);
          void refresh();
        }}
      />
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p className="mt-2 font-bold">{value}</p>
    </div>
  );
}

function formatTrendDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
    timeZone: "Asia/Seoul",
  }).format(new Date(value));
}

function ConsentToggle({
  title,
  description,
  checked,
  disabled,
  busy,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  busy: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-zinc-50 p-4 text-sm dark:bg-zinc-900">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 accent-orange-600"
      />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-zinc-500">{description}</span>
        <span className="mt-2 block text-xs font-semibold text-orange-700 dark:text-orange-300">
          {busy ? "저장 중…" : checked ? "저장 켜짐" : "저장 꺼짐"}
        </span>
      </span>
    </label>
  );
}

function TrendChart({
  title,
  unit,
  points,
  emptyMessage,
}: {
  title: string;
  unit: string;
  points: { label: string; value: number }[];
  emptyMessage: string;
}) {
  const maxValue = Math.max(1, ...points.map((point) => point.value));

  return (
    <figure className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <figcaption className="font-semibold">{title}</figcaption>
      {points.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">{emptyMessage}</p>
      ) : (
        <div
          role="img"
          aria-label={`${title}: ${points.map((point) => `${point.label} ${point.value}${unit}`).join(", ")}`}
          className="mt-3 flex h-36 items-end gap-2"
        >
          {points.map((point, index) => (
            <div key={`${point.label}-${index}`} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="max-w-full truncate text-[10px] text-zinc-600 dark:text-zinc-300">
                {point.value}
              </span>
              <div className="flex h-24 w-full items-end">
                <span
                  className="w-full rounded-t bg-orange-500"
                  style={{ height: `${point.value === 0 ? 4 : Math.max((point.value / maxValue) * 100, 8)}%` }}
                />
              </div>
              <span className="max-w-full truncate text-[10px] text-zinc-500">{point.label}</span>
            </div>
          ))}
        </div>
      )}
    </figure>
  );
}

function FeedbackList({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="font-semibold">{label}</p>
      <ul className="mt-1 list-inside list-disc space-y-1 text-zinc-600 dark:text-zinc-300">
        {items.map((item, index) => <li key={`${label}-${index}`}>{item}</li>)}
      </ul>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="mt-1 font-semibold">{value}</dd>
    </div>
  );
}

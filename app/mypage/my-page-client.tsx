"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { setPracticeSyncConsent } from "@/lib/account";
import { interviewTypes, roles, type InterviewMode, type InterviewRole, type InterviewType } from "@/lib/interview-options";
import { getSupabase } from "@/lib/supabase";
import { useAccount } from "@/lib/use-account";

type SavedPracticeRecord = {
  sessionId: string;
  questionOrder: number;
  answerMode: "voice" | "text";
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
      typeof entry.created_at !== "string"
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

    return {
      sessionId: entry.session_id,
      questionOrder: readNumber(entry.question_order, "문항 순서"),
      answerMode: entry.answer_mode,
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
  const visibleSessions = sessionsUserId === userId ? sessions : [];
  const loadingRecords =
    practiceSync && userId !== null && sessionsUserId !== userId && recordsErrorUserId !== userId;

  useEffect(() => {
    if (!userId || !practiceSync) return;

    let active = true;

    async function loadRecords() {
      const supabase = getSupabase();
      if (!supabase) throw new Error("연습 기록 기능을 사용할 수 없어요.");

      const { data: sessionData, error: sessionError } = await supabase
        .from("practice_sessions")
        .select(
          "id, role, interview_type, mode, question_count, avg_speed_spm, total_filler_count, total_duration_sec, created_at",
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
        .select("session_id, question_order, answer_mode, speed_spm, filler_total, duration_sec")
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
        if (active) {
          setSessionsUserId(null);
          setRecordsErrorUserId(userId);
          setRecordsError(
            error instanceof Error ? error.message : "연습 기록을 불러오지 못했어요. 다시 시도해 주세요.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [practiceSync, reloadKey, userId]);

  async function handleConsentChange(enabled: boolean) {
    setConsentError(null);
    if (!enabled && !window.confirm("연습 기록 저장을 끄면 저장된 기록이 모두 삭제됩니다. 계속할까요?")) {
      return;
    }

    setConsentBusy(true);
    setRecordsError(null);
    setRecordsErrorUserId(null);
    setSessionsUserId(null);
    try {
      await setPracticeSyncConsent(enabled);
      if (!enabled) setSessions([]);
      await refresh();
    } catch (error) {
      if (userId && practiceSync) setSessionsUserId(userId);
      setConsentError(
        error instanceof Error ? error.message : "연습 기록 설정을 바꾸지 못했어요. 다시 시도해 주세요.",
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
        error instanceof Error ? error.message : "면접 기록을 삭제하지 못했어요. 다시 시도해 주세요.",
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
  const hasFillerMetrics = visibleSessions.some((session) => session.totalFillerCount !== null);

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
          <Link href="/" className="text-sm font-semibold text-orange-700 dark:text-orange-300">
            ← take2
          </Link>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">마이페이지</h1>
          <p className="mt-2 text-sm text-zinc-500">{account.nickname}님의 면접 연습 기록</p>
        </div>
        <Link href="/" className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold dark:border-zinc-700">
          면접 연습하기
        </Link>
      </header>

      <section className="mt-7 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-bold">연습 기록 저장</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-500">
              동의하면 다음 연습부터 면접 유형과 말 속도·말버릇·답변 시간 같은 분석 수치를 최대 1년간 저장해요.
              답변 내용과 음성은 저장하지 않습니다.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-3 rounded-xl bg-zinc-100 px-4 py-3 text-sm font-semibold dark:bg-zinc-900">
            <input
              type="checkbox"
              checked={practiceSync}
              disabled={consentBusy}
              onChange={(event) => void handleConsentChange(event.target.checked)}
              className="h-4 w-4 accent-orange-600"
            />
            {consentBusy ? "저장 중…" : practiceSync ? "저장 켜짐" : "저장 꺼짐"}
          </label>
        </div>
        {consentError && (
          <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{consentError}</p>
        )}
        {practiceSync && (
          <p className="mt-3 text-xs leading-5 text-zinc-500">
            저장 동의를 끄면 보관 중인 연습 기록이 즉시 삭제됩니다. 저장 기간이 지난 기록은 자동 삭제돼요.
          </p>
        )}
      </section>

      {practiceSync && (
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
              <p className="mt-2 text-sm text-zinc-500">연습을 마치면 분석 수치가 여기에 쌓여요.</p>
              <Link href="/" className="mt-4 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white">
                첫 연습 시작하기
              </Link>
            </div>
          )}

          {visibleSessions.length > 0 && (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <StatCard label="불러온 면접" value={`${visibleSessions.length}회`} />
                <StatCard label="음성 답변 평균 말 속도" value={formatNullable(averageSpeed, "음절/분")} />
                <StatCard label="누적 말버릇" value={hasFillerMetrics ? `${totalFillerCount}회` : "음성 기록 없음"} />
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
                        value={session.totalFillerCount === null ? "음성 답변 없음" : `${session.totalFillerCount}회`}
                      />
                      <Metric label="음성 답변 시간" value={formatDuration(session.totalDurationSec)} />
                      <Metric label="답변 기록" value={`${session.records.length}개`} />
                    </dl>

                    {session.records.length > 0 && (
                      <details className="mt-4">
                        <summary className="cursor-pointer text-sm font-semibold">문항별 분석 보기</summary>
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

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="mt-1 font-semibold">{value}</dd>
    </div>
  );
}

"use client";

// 관리자 서비스 통계 화면.
// - 일별 숫자: service_daily_stats (매일 00:30 KST에 어제까지 집계)
// - 오늘 실시간 숫자와 최근 오류: service_logs
// 두 테이블 모두 RLS로 관리자만 읽을 수 있습니다. 화면의 관리자 확인은 안내용이고, 실제 차단은 DB가 합니다.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BarChart, LineChart } from "@/app/admin/stats/charts";
import { CenterMessage } from "@/app/community/community-shell";
import {
  EVENT_LABELS,
  RANGE_OPTIONS,
  fillDays,
  formatPercent,
  formatSeconds,
  kstTodayStartIso,
  parseDailyStats,
  parseRecentLogs,
  rangeDays,
  summarize,
  type DailyStat,
  type RangeDays,
  type RecentLog,
} from "@/lib/admin-stats";
import { getSupabase } from "@/lib/supabase";
import { useAccount } from "@/lib/use-account";
import { toUserMessage } from "@/lib/user-error";

type TodayCounts = { visits: number; interviewStarts: number; errors: number };

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; daily: DailyStat[]; recent: RecentLog[]; today: TodayCounts; loadedAt: number };

const MISSING_TABLE_CODES = new Set(["42P01", "PGRST205"]);

// 차트 색 (dataviz 기본 팔레트 1·2번, 라이트·다크 각각 검증된 값)
const vizVars =
  "[--surface:#ffffff] [--text-primary:#191919] [--text-secondary:#666666] [--grid:#e7e5e4] [--series-1:#257de0] [--series-2:#f47230] " +
  "dark:[--surface:#09090b] dark:[--text-primary:#efefef] dark:[--text-secondary:#9c9c9c] dark:[--grid:#27272a] dark:[--series-1:#338ced] dark:[--series-2:#e76624]";

const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950";

async function loadStats(): Promise<Omit<Extract<LoadState, { status: "ready" }>, "status">> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase 설정이 없어 통계를 불러올 수 없어요.");

  const now = Date.now();
  const days = rangeDays(now, 90);
  const todayStart = kstTodayStartIso(now);
  const countToday = (filter: { event?: string; level?: string }) => {
    let query = supabase.from("service_logs").select("id", { count: "exact", head: true }).gte("created_at", todayStart);
    if (filter.event) query = query.eq("event_name", filter.event);
    if (filter.level) query = query.eq("level", filter.level);
    return query;
  };

  const [dailyRes, recentRes, visitsRes, startsRes, errorsRes] = await Promise.all([
    supabase.from("service_daily_stats").select("*").gte("day", days[0]).lte("day", days[days.length - 1]).order("day"),
    supabase
      .from("service_logs")
      .select("id, event_name, level, page, status_code, error_code, created_at")
      .in("level", ["warn", "error"])
      .order("id", { ascending: false })
      .limit(20),
    countToday({ event: "page_view" }),
    countToday({ event: "interview_start" }),
    countToday({ level: "error" }),
  ]);

  for (const res of [dailyRes, recentRes, visitsRes, startsRes, errorsRes]) {
    if (res.error) {
      if (MISSING_TABLE_CODES.has(res.error.code)) {
        throw new Error("통계 테이블이 아직 없어요. supabase/migrations의 service_logs, service_daily_stats SQL을 먼저 실행해 주세요.");
      }
      throw res.error;
    }
  }

  return {
    daily: fillDays(parseDailyStats(dailyRes.data), days),
    recent: parseRecentLogs(recentRes.data),
    today: { visits: visitsRes.count ?? 0, interviewStarts: startsRes.count ?? 0, errors: errorsRes.count ?? 0 },
    loadedAt: now,
  };
}

function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className={card}>
      <p className="text-xs font-semibold text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-zinc-500">{note}</p>}
    </div>
  );
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminStats() {
  const { account } = useAccount();
  const isAdmin = account.status === "ready" && account.isAdmin;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [range, setRange] = useState<RangeDays>(7);
  const [showTable, setShowTable] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isAdmin) return;
    let alive = true;
    loadStats()
      .then((data) => alive && setState({ status: "ready", ...data }))
      .catch((error: unknown) => alive && setState({ status: "error", message: toUserMessage(error, "통계를 불러오지 못했어요.") }));
    return () => {
      alive = false;
    };
  }, [isAdmin, reloadKey]);

  const visible = useMemo(() => (state.status === "ready" ? state.daily.slice(-range) : []), [state, range]);
  const summary = useMemo(() => summarize(visible), [visible]);

  if (account.status === "loading") return <CenterMessage title="계정 정보를 확인하는 중…" />;
  if (!isAdmin) {
    return (
      <CenterMessage title="관리자만 볼 수 있는 화면이에요">
        <Link href="/" className="font-semibold text-orange-600 hover:underline">
          처음으로 돌아가기
        </Link>
      </CenterMessage>
    );
  }
  if (state.status === "loading") return <CenterMessage title="통계를 불러오는 중…" />;
  if (state.status === "error") {
    return (
      <CenterMessage title="통계를 불러오지 못했어요">
        <p>{state.message}</p>
        <button
          type="button"
          onClick={() => {
            setState({ status: "loading" });
            setReloadKey((key) => key + 1);
          }}
          className="mt-4 rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
        >
          다시 불러오기
        </button>
      </CenterMessage>
    );
  }

  const days = visible.map((d) => d.day);
  const hasAnyData = state.daily.some((d) => d.visits + d.interviewStarts + d.errors + d.warns > 0);

  return (
    <div className={vizVars}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-[11px] font-bold text-white">관리자</span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">서비스 통계</h1>
          <p className="mt-2 text-sm text-zinc-500">
            일별 숫자는 매일 00:30에 어제까지 집계돼요. 오늘 숫자와 최근 오류는 지금 기준이에요. (불러온 시각 {formatTime(new Date(state.loadedAt).toISOString())})
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setState({ status: "loading" });
            setReloadKey((key) => key + 1);
          }}
          className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:border-orange-400 dark:border-zinc-700"
        >
          새로고침
        </button>
      </header>

      <section className="mt-6" aria-labelledby="today-title">
        <h2 id="today-title" className="text-sm font-bold text-zinc-600 dark:text-zinc-300">오늘 (실시간)</h2>
        <div className="mt-2 grid grid-cols-3 gap-3">
          <StatTile label="페이지 접속" value={state.today.visits.toLocaleString("ko-KR")} />
          <StatTile label="면접 시작" value={state.today.interviewStarts.toLocaleString("ko-KR")} />
          <StatTile label="오류" value={state.today.errors.toLocaleString("ko-KR")} />
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="기간" className="inline-flex rounded-xl border border-zinc-300 p-1 dark:border-zinc-700">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={range === option}
              onClick={() => setRange(option)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                range === option ? "bg-orange-500 text-white" : "text-zinc-600 hover:text-orange-600 dark:text-zinc-300"
              }`}
            >
              최근 {option}일
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((value) => !value)}
          aria-expanded={showTable}
          className="text-sm font-semibold text-zinc-600 hover:text-orange-600 dark:text-zinc-300"
        >
          {showTable ? "그래프로 보기" : "표로 보기"}
        </button>
      </div>

      <section className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="기간 요약">
        <StatTile label="페이지 접속" value={summary.visits.toLocaleString("ko-KR")} />
        <StatTile
          label="면접 완료율"
          value={formatPercent(summary.completionRate)}
          note={`시작 ${summary.interviewStarts} · 완료 ${summary.interviewCompletes}`}
        />
        <StatTile label="AI 피드백 성공률" value={formatPercent(summary.aiFeedbackSuccessRate)} />
        <StatTile label="AI 피드백 평균 시간" value={formatSeconds(summary.avgAiFeedbackMs)} />
        <StatTile label="오류" value={summary.errors.toLocaleString("ko-KR")} note={`경고 ${summary.warns}`} />
        <StatTile
          label="기록 저장 · 로그인"
          value={`${visible.reduce((t, d) => t + d.practiceSaves, 0)} · ${visible.reduce((t, d) => t + d.logins, 0)}`}
        />
      </section>

      {!hasAnyData && (
        <p className="mt-4 rounded-xl bg-orange-50 px-4 py-3 text-sm text-orange-900 dark:bg-orange-950/40 dark:text-orange-200">
          아직 집계된 데이터가 없어요. 로그가 쌓이면 다음 날 00:30부터 그래프에 나타나요.
        </p>
      )}

      {showTable ? (
        <section className={`${card} mt-4 overflow-x-auto`} aria-label="일별 통계 표">
          <table className="w-full min-w-[640px] text-right text-sm tabular-nums">
            <thead className="text-xs text-zinc-500">
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="py-2 text-left font-semibold">날짜</th>
                <th className="py-2 font-semibold">접속</th>
                <th className="py-2 font-semibold">면접 시작</th>
                <th className="py-2 font-semibold">면접 완료</th>
                <th className="py-2 font-semibold">AI 성공</th>
                <th className="py-2 font-semibold">AI 실패</th>
                <th className="py-2 font-semibold">AI 평균</th>
                <th className="py-2 font-semibold">경고</th>
                <th className="py-2 font-semibold">오류</th>
              </tr>
            </thead>
            <tbody>
              {[...visible].reverse().map((d) => (
                <tr key={d.day} className="border-b border-zinc-100 last:border-0 dark:border-zinc-900">
                  <td className="py-2 text-left">{d.day}</td>
                  <td className="py-2">{d.visits}</td>
                  <td className="py-2">{d.interviewStarts}</td>
                  <td className="py-2">{d.interviewCompletes}</td>
                  <td className="py-2">{d.aiFeedbackOk}</td>
                  <td className="py-2">{d.aiFeedbackFail}</td>
                  <td className="py-2">{formatSeconds(d.avgAiFeedbackMs)}</td>
                  <td className="py-2">{d.warns}</td>
                  <td className="py-2">{d.errors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <div className="mt-4 grid gap-4">
          <section className={card}>
            <h2 className="font-bold">일별 페이지 접속</h2>
            <p className="mb-3 mt-1 text-xs text-zinc-500">페이지가 열린 횟수예요. 사람 수가 아니에요.</p>
            <BarChart data={visible.map((d) => ({ day: d.day, value: d.visits }))} name="접속" unit="회" />
          </section>
          <section className={card}>
            <h2 className="mb-3 font-bold">면접 시작과 완료</h2>
            <LineChart
              days={days}
              series={[
                { name: "면접 시작", color: "var(--series-1)", values: visible.map((d) => d.interviewStarts) },
                { name: "면접 완료", color: "var(--series-2)", values: visible.map((d) => d.interviewCompletes) },
              ]}
            />
          </section>
          <section className={card}>
            <h2 className="font-bold">일별 오류</h2>
            <p className="mb-3 mt-1 text-xs text-zinc-500">level이 error인 로그 수예요. 네트워크·사용량 초과 같은 예상 가능한 실패(경고)는 빠져요.</p>
            <BarChart data={visible.map((d) => ({ day: d.day, value: d.errors }))} name="오류" unit="건" />
          </section>
        </div>
      )}

      <section className={`${card} mt-6`} aria-labelledby="recent-title">
        <h2 id="recent-title" className="font-bold">최근 오류·경고 20건</h2>
        {state.recent.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">기록된 오류나 경고가 없어요.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-zinc-500">
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="py-2 font-semibold">시각</th>
                  <th className="py-2 font-semibold">수준</th>
                  <th className="py-2 font-semibold">이벤트</th>
                  <th className="py-2 font-semibold">페이지</th>
                  <th className="py-2 font-semibold">코드</th>
                </tr>
              </thead>
              <tbody>
                {state.recent.map((log) => (
                  <tr key={log.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-900">
                    <td className="py-2 tabular-nums text-zinc-500">{formatTime(log.createdAt)}</td>
                    <td className="py-2">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${
                          log.level === "error"
                            ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                            : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                        }`}
                      >
                        {log.level === "error" ? "✕ 오류" : "! 경고"}
                      </span>
                    </td>
                    <td className="py-2">{EVENT_LABELS[log.eventName] ?? log.eventName}</td>
                    <td className="py-2 font-mono text-xs">{log.page}</td>
                    <td className="py-2 font-mono text-xs">
                      {[log.statusCode, log.errorCode].filter((v) => v !== null).join(" · ") || "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

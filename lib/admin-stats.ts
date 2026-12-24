// 관리자 통계 화면에서 쓰는 계산 (화면·DB와 분리해 테스트합니다).
// 데이터: service_daily_stats(일별 집계, 어제까지), service_logs(오늘 실시간, 최근 오류).
// 날짜는 모두 한국 시간(Asia/Seoul) 기준입니다.

export type DailyStat = {
  day: string; // YYYY-MM-DD
  visits: number;
  interviewStarts: number;
  interviewCompletes: number;
  aiFeedbackOk: number;
  aiFeedbackFail: number;
  aiFollowUps: number;
  practiceSaves: number;
  logins: number;
  warns: number;
  errors: number;
  avgAiFeedbackMs: number | null;
};

export type StatsSummary = {
  visits: number;
  interviewStarts: number;
  interviewCompletes: number;
  /** 면접 완료 / 시작. 시작이 0이면 null */
  completionRate: number | null;
  /** AI 피드백 성공 / 전체 요청. 요청이 0이면 null */
  aiFeedbackSuccessRate: number | null;
  /** 성공 건수로 가중한 평균 AI 피드백 시간 */
  avgAiFeedbackMs: number | null;
  warns: number;
  errors: number;
};

export type RecentLog = {
  id: number;
  eventName: string;
  level: "warn" | "error";
  page: string;
  statusCode: number | null;
  errorCode: string | null;
  createdAt: string;
};

export const RANGE_OPTIONS = [7, 30, 90] as const;
export type RangeDays = (typeof RANGE_OPTIONS)[number];

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function int(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

/** 한국 시간 기준 오늘 날짜 (YYYY-MM-DD). */
export function kstToday(now: number): string {
  return new Date(now + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 한국 시간 오늘 0시를 UTC ISO 문자열로. service_logs.created_at 비교용. */
export function kstTodayStartIso(now: number): string {
  return new Date(Date.parse(`${kstToday(now)}T00:00:00Z`) - KST_OFFSET_MS).toISOString();
}

/** YYYY-MM-DD에 days를 더한 날짜. */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 어제부터 거슬러 올라간 range일의 날짜 목록 (오래된 날짜가 먼저). */
export function rangeDays(now: number, range: number): string[] {
  const today = kstToday(now);
  return Array.from({ length: range }, (_, index) => addDays(today, index - range));
}

/** DB 행을 화면용으로 바꿉니다. 형식이 틀린 행은 버립니다. */
export function parseDailyStats(rows: unknown): DailyStat[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (!isObject(row) || typeof row.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.day)) return [];
    return [
      {
        day: row.day,
        visits: int(row.visits),
        interviewStarts: int(row.interview_starts),
        interviewCompletes: int(row.interview_completes),
        aiFeedbackOk: int(row.ai_feedback_ok),
        aiFeedbackFail: int(row.ai_feedback_fail),
        aiFollowUps: int(row.ai_follow_ups),
        practiceSaves: int(row.practice_saves),
        logins: int(row.logins),
        warns: int(row.warns),
        errors: int(row.errors),
        avgAiFeedbackMs:
          typeof row.avg_ai_feedback_ms === "number" && Number.isFinite(row.avg_ai_feedback_ms)
            ? Math.round(row.avg_ai_feedback_ms)
            : null,
      },
    ];
  });
}

function emptyDay(day: string): DailyStat {
  return {
    day,
    visits: 0,
    interviewStarts: 0,
    interviewCompletes: 0,
    aiFeedbackOk: 0,
    aiFeedbackFail: 0,
    aiFollowUps: 0,
    practiceSaves: 0,
    logins: 0,
    warns: 0,
    errors: 0,
    avgAiFeedbackMs: null,
  };
}

/** 기간 안의 모든 날짜를 채웁니다. 집계 행이 없는 날은 0으로. */
export function fillDays(stats: DailyStat[], days: string[]): DailyStat[] {
  const byDay = new Map(stats.map((stat) => [stat.day, stat]));
  return days.map((day) => byDay.get(day) ?? emptyDay(day));
}

export function summarize(stats: DailyStat[]): StatsSummary {
  const sum = (pick: (stat: DailyStat) => number) => stats.reduce((total, stat) => total + pick(stat), 0);
  const visits = sum((s) => s.visits);
  const interviewStarts = sum((s) => s.interviewStarts);
  const interviewCompletes = sum((s) => s.interviewCompletes);
  const aiOk = sum((s) => s.aiFeedbackOk);
  const aiFail = sum((s) => s.aiFeedbackFail);
  const timed = stats.filter((s) => s.avgAiFeedbackMs !== null && s.aiFeedbackOk > 0);
  const timedCount = timed.reduce((total, s) => total + s.aiFeedbackOk, 0);

  return {
    visits,
    interviewStarts,
    interviewCompletes,
    completionRate: interviewStarts > 0 ? interviewCompletes / interviewStarts : null,
    aiFeedbackSuccessRate: aiOk + aiFail > 0 ? aiOk / (aiOk + aiFail) : null,
    avgAiFeedbackMs:
      timedCount > 0
        ? Math.round(timed.reduce((total, s) => total + (s.avgAiFeedbackMs ?? 0) * s.aiFeedbackOk, 0) / timedCount)
        : null,
    warns: sum((s) => s.warns),
    errors: sum((s) => s.errors),
  };
}

export function parseRecentLogs(rows: unknown): RecentLog[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (
      !isObject(row) ||
      typeof row.id !== "number" ||
      typeof row.event_name !== "string" ||
      (row.level !== "warn" && row.level !== "error") ||
      typeof row.page !== "string" ||
      typeof row.created_at !== "string"
    ) {
      return [];
    }
    return [
      {
        id: row.id,
        eventName: row.event_name,
        level: row.level,
        page: row.page,
        statusCode: typeof row.status_code === "number" ? row.status_code : null,
        errorCode: typeof row.error_code === "string" ? row.error_code : null,
        createdAt: row.created_at,
      },
    ];
  });
}

/** 0.873 → "87%", null → "–" */
export function formatPercent(value: number | null): string {
  return value === null ? "–" : `${Math.round(value * 100)}%`;
}

/** 1234 → "1.2초", 850 → "0.9초", null → "–" */
export function formatSeconds(ms: number | null): string {
  return ms === null ? "–" : `${(ms / 1000).toFixed(1)}초`;
}

/** "2026-12-24" → "12/24" */
export function shortDay(day: string): string {
  return `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}`;
}

/** 축 눈금: 0부터 max를 덮는 보기 좋은 값 4~5개. */
export function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((candidate) => candidate >= rough) ?? 10 * power;
  const ticks: number[] = [];
  for (let value = 0; value < max + step; value += step) ticks.push(value);
  return ticks;
}

/** 이벤트 이름을 화면용 한국어로. */
export const EVENT_LABELS: Record<string, string> = {
  page_view: "페이지 접속",
  interview_start: "면접 시작",
  interview_complete: "면접 완료",
  login_start: "로그인 시작",
  login_callback: "로그인 처리",
  ai_follow_up: "AI 꼬리질문",
  ai_feedback: "AI 피드백",
  practice_save: "연습 기록 저장",
  post_save: "게시글 저장",
  data_load: "데이터 불러오기",
  client_error: "화면 오류",
  unhandled_rejection: "처리 안 된 비동기 오류",
};

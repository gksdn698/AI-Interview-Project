// 서비스 로그 수집 (브라우저 전용).
// - sendLog()로 이벤트를 Supabase Edge Function(log-event)에 보냅니다. DB에 직접 쓰지 않습니다.
// - 보내는 값: 이벤트명, 로그 레벨, 페이지 경로, 처리 시간, HTTP 상태 코드, 오류 코드, 발생 시간.
// - 보내지 않는 값: 답변·질문·게시글 원문, 오류 메시지 원문, 쿼리스트링, 이메일·닉네임·user_id, 키·토큰.
// - 로그 전송이 실패해도 예외를 던지지 않고 화면 동작을 기다리게 하지 않습니다 (fire-and-forget).
//
// 이벤트 허용 목록은 supabase/functions/log-event/index.ts에도 같은 내용이 있습니다. 바꾸면 둘 다 바꾸세요.

export type LogLevel = "info" | "warn" | "error";

/** 이벤트 허용 목록과 이벤트별로 쓸 수 있는 레벨. */
export const LOG_EVENTS = {
  page_view: ["info"],
  interview_start: ["info"],
  interview_complete: ["info"],
  login_start: ["info"],
  login_callback: ["info", "error"],
  ai_follow_up: ["info", "warn", "error"],
  ai_feedback: ["info", "warn", "error"],
  practice_save: ["info", "error"],
  post_save: ["info", "error"],
  data_load: ["error"],
  client_error: ["error"],
  unhandled_rejection: ["error"],
} as const satisfies Record<string, readonly LogLevel[]>;

export type LogEvent = keyof typeof LOG_EVENTS;

export type LogInput = {
  event: LogEvent;
  level?: LogLevel;
  durationMs?: number;
  statusCode?: number;
  errorCode?: string;
  /** 기본은 지금 주소의 경로. 화면 이동 직전처럼 주소가 아직 안 바뀌었을 때만 넘깁니다. */
  page?: string;
};

export type LogPayload = {
  event_name: LogEvent;
  level: LogLevel;
  page: string;
  duration_ms: number | null;
  status_code: number | null;
  error_code: string | null;
  occurred_at: string;
};

const PAGE_MAX = 120;
const DURATION_MAX_MS = 600_000;
const ERROR_CODE = /^[A-Za-z0-9_]{1,40}$/;
const CLIENT_MAX_PER_MINUTE = 30;
const SAME_LOG_COOLDOWN_MS = 5_000;
const SEND_TIMEOUT_MS = 5_000;

export function isLogEvent(value: unknown): value is LogEvent {
  return typeof value === "string" && Object.hasOwn(LOG_EVENTS, value);
}

/** 경로만 남깁니다. 쿼리스트링·해시는 버리고, 허용하지 않는 문자는 _로 바꿉니다. */
export function sanitizePage(pathname: string): string {
  const path = pathname.split(/[?#]/)[0] || "/";
  const cleaned = path.replace(/[^A-Za-z0-9/_-]/g, "_").slice(0, PAGE_MAX);
  return cleaned.startsWith("/") ? cleaned : `/${cleaned}`.slice(0, PAGE_MAX);
}

/** 오류에서 원문 메시지 대신 짧은 코드만 꺼냅니다 (Postgres 코드 → 오류 종류 이름 → unknown). */
export function errorCodeOf(error: unknown): string {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  if (typeof error === "object" && error !== null) {
    const { code, name, message } = error as { code?: unknown; name?: unknown; message?: unknown };
    if (typeof code === "string" && ERROR_CODE.test(code)) return code;
    if (typeof message === "string" && /failed to fetch|networkerror|load failed|fetch failed/i.test(message)) {
      return "network";
    }
    if (typeof name === "string" && ERROR_CODE.test(name)) return name;
  }
  return "unknown";
}

/** AI API 실패 레벨: 네트워크·시간 초과·사용량 초과처럼 예상 가능한 실패는 warn, 나머지는 error. */
export function apiFailLevel(statusCode: number | undefined, errorCode?: string): LogLevel {
  if (statusCode === 429 || statusCode === 503) return "warn";
  if (errorCode === "network" || errorCode === "offline" || errorCode === "TimeoutError") return "warn";
  return "error";
}

/** 보낼 값을 만들고 검증합니다. 허용하지 않는 이벤트·레벨이면 null. */
export function buildLogPayload(input: LogInput, pathname: string, now: number): LogPayload | null {
  if (!isLogEvent(input.event)) return null;
  const allowed: readonly LogLevel[] = LOG_EVENTS[input.event];
  const level = input.level ?? allowed[0];
  if (!allowed.includes(level)) return null;

  const duration =
    typeof input.durationMs === "number" && Number.isFinite(input.durationMs)
      ? Math.min(DURATION_MAX_MS, Math.max(0, Math.round(input.durationMs)))
      : null;
  const status =
    typeof input.statusCode === "number" && Number.isInteger(input.statusCode) && input.statusCode >= 0 && input.statusCode <= 599
      ? input.statusCode
      : null;
  const errorCode = typeof input.errorCode === "string" && ERROR_CODE.test(input.errorCode) ? input.errorCode : null;

  return {
    event_name: input.event,
    level,
    page: sanitizePage(input.page ?? pathname),
    duration_ms: duration,
    status_code: status,
    error_code: errorCode,
    occurred_at: new Date(now).toISOString(),
  };
}

/** 처리 시간 측정: const done = startTimer(); ... done() → 경과 ms. */
export function startTimer(): () => number {
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  return () => (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const endpoint = supabaseUrl ? `${supabaseUrl.replace(/\/$/, "")}/functions/v1/log-event` : null;

let recentSends: number[] = [];
const lastSentByKey = new Map<string, number>();

/**
 * 로그 한 건을 보냅니다. 절대 예외를 던지지 않고, 결과를 기다리지 않습니다.
 * 같은 로그가 5초 안에 반복되거나 1분에 30건을 넘으면 브라우저에서 먼저 버립니다.
 */
export function sendLog(input: LogInput): void {
  try {
    if (typeof window === "undefined" || !endpoint) return;
    if (navigator.onLine === false) return;

    const now = Date.now();
    const payload = buildLogPayload(input, window.location.pathname, now);
    if (!payload) return;

    const key = `${payload.event_name}|${payload.level}|${payload.page}|${payload.error_code ?? ""}`;
    const last = lastSentByKey.get(key);
    if (last !== undefined && now - last < SAME_LOG_COOLDOWN_MS) return;
    recentSends = recentSends.filter((at) => now - at < 60_000);
    if (recentSends.length >= CLIENT_MAX_PER_MINUTE) return;
    recentSends.push(now);
    lastSentByKey.set(key, now);
    if (lastSentByKey.size > 100) lastSentByKey.clear();

    void fetch(endpoint, {
      method: "POST",
      // text/plain이면 CORS 사전 요청(OPTIONS)이 생기지 않습니다.
      // keepalive 요청은 브라우저에 따라 사전 요청을 지원하지 않아, 화면 이동 직전 로그가 사라질 수 있습니다.
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: "omit",
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    }).catch(() => {
      // 로그 저장 실패는 무시합니다. 서비스 기능에 영향을 주지 않습니다.
    });
  } catch {
    // 로그 코드의 어떤 오류도 화면으로 퍼지지 않게 막습니다.
  }
}

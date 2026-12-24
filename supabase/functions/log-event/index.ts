// Supabase Edge Function: log-event
// 브라우저가 보낸 서비스 로그 한 건을 검증한 뒤 public.service_logs에 저장합니다.
//
// 막는 것
// - 허용 목록에 없는 이벤트·레벨, 형식이 틀린 값, 정해지지 않은 필드 (원문이 섞여 들어오는 것 방지)
// - 허용하지 않은 출처(Origin)
// - 너무 큰 요청 (2KB 초과)
// - 과도한 요청: IP 해시당 1분 60건, 전체 하루 20,000건
//
// 비밀값 (Dashboard > Edge Functions > Secrets 또는 `supabase secrets set`)
// - LOG_ALLOWED_ORIGINS : 쉼표로 구분한 허용 출처. 예) https://take2.vercel.app,http://localhost:3000
// - LOG_IP_SALT         : IP를 해시할 때 섞는 임의 문자열 (32자 이상 권장)
// - SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 는 Supabase가 자동으로 넣어 줍니다. 코드·GitHub에 적지 않습니다.
//
// 이벤트 허용 목록은 lib/logger.ts의 LOG_EVENTS와 같아야 합니다.

import { createClient } from "npm:@supabase/supabase-js@2";

type Level = "info" | "warn" | "error";

const LOG_EVENTS: Record<string, readonly Level[]> = {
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
};

const ALLOWED_FIELDS = new Set([
  "event_name",
  "level",
  "page",
  "duration_ms",
  "status_code",
  "error_code",
  "occurred_at",
]);

const MAX_BODY_BYTES = 2_048;
const PER_MINUTE_LIMIT = 60;
const GLOBAL_DAILY_LIMIT = 20_000;
const CLOCK_SKEW_MS = 10 * 60 * 1000;
const PAGE = /^\/[A-Za-z0-9/_-]{0,119}$/;
const ERROR_CODE = /^[A-Za-z0-9_]{1,40}$/;

const allowedOrigins = (Deno.env.get("LOG_ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const ipSalt = Deno.env.get("LOG_IP_SALT") ?? "";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

function corsHeaders(origin: string | null): HeadersInit {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowedOrigins.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function reply(status: number, origin: string | null, body?: Record<string, unknown>) {
  return new Response(body ? JSON.stringify(body) : null, {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

type LogRow = {
  event_name: string;
  level: Level;
  page: string;
  duration_ms: number | null;
  status_code: number | null;
  error_code: string | null;
  occurred_at: string;
};

/** 허용된 필드와 형식만 통과시킵니다. 하나라도 틀리면 null. */
function validate(body: unknown): LogRow | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some((key) => !ALLOWED_FIELDS.has(key))) return null;

  const { event_name, level, page, duration_ms, status_code, error_code, occurred_at } = input;
  if (typeof event_name !== "string" || !Object.hasOwn(LOG_EVENTS, event_name)) return null;
  if (typeof level !== "string" || !LOG_EVENTS[event_name].includes(level as Level)) return null;
  if (typeof page !== "string" || !PAGE.test(page)) return null;

  const isOptionalInt = (value: unknown, min: number, max: number) =>
    value === null || value === undefined || (Number.isInteger(value) && (value as number) >= min && (value as number) <= max);
  if (!isOptionalInt(duration_ms, 0, 600_000)) return null;
  if (!isOptionalInt(status_code, 0, 599)) return null;
  if (!(error_code === null || error_code === undefined || (typeof error_code === "string" && ERROR_CODE.test(error_code)))) {
    return null;
  }

  // 발생 시간: 형식이 틀리거나 서버 시각과 10분 넘게 차이 나면 서버 시각을 씁니다.
  const now = Date.now();
  const clientTime = typeof occurred_at === "string" ? Date.parse(occurred_at) : Number.NaN;
  const occurred = Number.isFinite(clientTime) && Math.abs(clientTime - now) <= CLOCK_SKEW_MS ? clientTime : now;

  return {
    event_name,
    level: level as Level,
    page,
    duration_ms: (duration_ms as number | null | undefined) ?? null,
    status_code: (status_code as number | null | undefined) ?? null,
    error_code: (error_code as string | null | undefined) ?? null,
    occurred_at: new Date(occurred).toISOString(),
  };
}

async function ipBucket(request: Request): Promise<string> {
  const ip =
    // Supabase 게이트웨이는 x-forwarded-for 맨 앞에 접속자 IP를 넣습니다.
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ipSalt}:${ip}`));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `ip:${hex.slice(0, 32)}`;
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  const originAllowed = !!origin && allowedOrigins.includes(origin);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: originAllowed ? 204 : 403, headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") return reply(405, origin, { error: "method_not_allowed" });
  if (!originAllowed) return reply(403, origin, { error: "origin_not_allowed" });
  if (!ipSalt) return reply(500, origin, { error: "not_configured" });

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return reply(413, origin, { error: "too_large" });

  let body: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return reply(413, origin, { error: "too_large" });
    body = JSON.parse(raw);
  } catch {
    return reply(400, origin, { error: "invalid_json" });
  }

  const row = validate(body);
  if (!row) return reply(400, origin, { error: "invalid_log" });

  const { data: allowed, error: limitError } = await supabase.rpc("hit_service_log_rate_limit", {
    p_bucket: await ipBucket(request),
    p_per_minute: PER_MINUTE_LIMIT,
    p_global_daily: GLOBAL_DAILY_LIMIT,
  });
  if (limitError) {
    console.error("rate limit check failed", limitError.code);
    return reply(500, origin, { error: "rate_limit_unavailable" });
  }
  if (allowed !== true) return reply(429, origin, { error: "rate_limited" });

  const { error: insertError } = await supabase.from("service_logs").insert(row);
  if (insertError) {
    // 오류 코드만 남깁니다. 요청 본문은 출력하지 않습니다.
    console.error("insert failed", insertError.code);
    return reply(500, origin, { error: "insert_failed" });
  }
  return reply(201, origin, { ok: true });
});

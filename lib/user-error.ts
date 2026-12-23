// 사용자에게 보여 줄 오류 문구를 고릅니다.
// - 인터넷이 끊겼거나 요청 자체가 실패했으면 연결 확인 안내를 보여 줍니다.
// - 우리가 직접 쓴 한국어 문구는 그대로 보여 줍니다.
// - Supabase 등 라이브러리가 준 영어 원문은 숨기고 대신 fallback 문구를 보여 줍니다.

export const NETWORK_ERROR_MESSAGE = "인터넷 연결이 끊긴 것 같아요. 연결을 확인하고 다시 시도해 주세요.";
export const REQUEST_TIMEOUT_MESSAGE = "응답이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.";

const HANGUL = /[가-힣]/;
const NETWORK_FAILURE = /failed to fetch|networkerror|network request failed|load failed|fetch failed/i;

function messageOf(error: unknown): string | null {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const { message } = error as { message: unknown };
    return typeof message === "string" ? message : null;
  }
  return typeof error === "string" ? error : null;
}

function nameOf(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "name" in error) {
    const { name } = error as { name: unknown };
    return typeof name === "string" ? name : null;
  }
  return null;
}

/** 지금 브라우저가 오프라인이라고 알려 주는지. 서버에서는 항상 false. */
export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** 요청이 네트워크 문제로 실패했는지 (오프라인이거나 fetch가 서버에 닿지 못함). */
export function isNetworkError(error: unknown): boolean {
  if (isOffline()) return true;
  const message = messageOf(error);
  return message !== null && NETWORK_FAILURE.test(message);
}

export function isTimeoutError(error: unknown): boolean {
  return nameOf(error) === "TimeoutError";
}

/** 화면에 보여 줄 한국어 오류 문구. */
export function toUserMessage(error: unknown, fallback: string): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (isTimeoutError(error)) return REQUEST_TIMEOUT_MESSAGE;
  const message = messageOf(error)?.trim();
  return message && HANGUL.test(message) ? message : fallback;
}

export const AI_FEEDBACK_UNAVAILABLE = "AI 피드백을 잠시 쓸 수 없어요.";

/** Gemini 실패 이유별 안내 문구. 키 문제처럼 사용자가 할 수 있는 게 없으면 일반 문구를 씁니다. */
export function aiFailureMessage(code: string): string {
  switch (code) {
    case "rate_limited":
      return "지금 AI 사용량이 많아 잠시 막혔어요. 1~2분 뒤에 다시 시도해 주세요.";
    case "timeout":
    case "service_unavailable":
    case "unavailable":
    case "busy":
      return "AI 서버가 혼잡해요. 잠시 후 다시 시도해 주세요.";
    case "invalid_output":
      return "AI 응답을 읽지 못했어요. 다시 시도해 주세요.";
    default:
      return AI_FEEDBACK_UNAVAILABLE;
  }
}

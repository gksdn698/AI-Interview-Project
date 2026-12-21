type GeminiJsonFailureCode =
  | "missing_key"
  | "invalid_key"
  | "rate_limited"
  | "timeout"
  | "service_unavailable"
  | "unavailable"
  | "busy"
  | "invalid_output";

export type GeminiJsonResult =
  | { ok: true; value: unknown }
  | { ok: false; code: GeminiJsonFailureCode };

type GeminiJsonRequest = {
  instructions: string;
  input: unknown;
  schema: object;
  maxOutputTokens: number;
};

const PRIMARY_GEMINI_MODEL = "gemini-3.8-flash";
const FALLBACK_GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash"] as const;
const GEMINI_TIMEOUT_MS = 45_000;
const FALLBACK_GEMINI_TIMEOUT_MS = 20_000;
const RETRY_DELAYS_MS = [1_000, 2_000, 4_000] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getOutputText(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.candidates)) return null;

  const candidate = payload.candidates[0];
  if (!isRecord(candidate) || !isRecord(candidate.content) || !Array.isArray(candidate.content.parts)) {
    return null;
  }

  const parts = candidate.content.parts.flatMap((part) =>
    isRecord(part) && typeof part.text === "string" && part.thought !== true ? [part.text] : [],
  );
  return parts.length ? parts.join("") : null;
}

function isQuotaFailure(payload: unknown) {
  if (!isRecord(payload) || !isRecord(payload.error)) return false;
  const error = JSON.stringify(payload.error).toLowerCase();
  return error.includes("resource_exhausted") || error.includes("quota");
}

async function requestGeminiModel(
  { instructions, input, schema, maxOutputTokens }: GeminiJsonRequest,
  apiKey: string,
  model: string,
  timeoutMs = GEMINI_TIMEOUT_MS,
): Promise<GeminiJsonResult> {
  const startedAt = Date.now();
  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions }] },
          contents: [{ role: "user", parts: [{ text: JSON.stringify(input) }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: schema,
            maxOutputTokens,
            thinkingConfig: { thinkingLevel: "LOW" },
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    if (timedOut) {
      console.warn("[Gemini] request timed out", {
        model,
        timeoutMs,
      });
    } else {
      console.error("[Gemini] request failed before receiving a response", {
        model,
        errorName: error instanceof Error ? error.name : "unknown",
      });
    }
    return {
      ok: false,
      code: timedOut ? "timeout" : "unavailable",
    };
  }

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch (error) {
      console.warn("[Gemini] error response was not valid JSON", {
        model,
        httpStatus: response.status,
        errorName: error instanceof Error ? error.name : "unknown",
      });
    }
    const apiError = isRecord(payload) && isRecord(payload.error) ? payload.error : null;
    console.error("[Gemini] API returned an error", {
      model,
      httpStatus: response.status,
      apiStatus: apiError && typeof apiError.status === "string" ? apiError.status : undefined,
      apiCode: apiError && typeof apiError.code === "number" ? apiError.code : undefined,
      durationMs: Date.now() - startedAt,
    });
    if (response.status === 429 || isQuotaFailure(payload)) return { ok: false, code: "rate_limited" };
    if (response.status === 401 || response.status === 403) return { ok: false, code: "invalid_key" };
    if (response.status === 503) return { ok: false, code: "service_unavailable" };
    return { ok: false, code: "unavailable" };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, code: "invalid_output" };
  }

  console.info("[Gemini] response received", {
    model,
    httpStatus: response.status,
    durationMs: Date.now() - startedAt,
  });

  const outputText = getOutputText(payload);
  if (!outputText) return { ok: false, code: "invalid_output" };

  try {
    return { ok: true, value: JSON.parse(outputText) };
  } catch {
    return { ok: false, code: "invalid_output" };
  }
}

function isRetryable(result: GeminiJsonResult) {
  return !result.ok && (result.code === "service_unavailable" || result.code === "timeout");
}

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

export async function requestGeminiJson(request: GeminiJsonRequest): Promise<GeminiJsonResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ok: false, code: "missing_key" };

  let primaryResult = await requestGeminiModel(request, apiKey, PRIMARY_GEMINI_MODEL);
  if (primaryResult.ok) return primaryResult;
  if (primaryResult.code !== "rate_limited" && !isRetryable(primaryResult)) return primaryResult;

  if (isRetryable(primaryResult)) {
    for (const [index, delayMs] of RETRY_DELAYS_MS.entries()) {
      console.warn("[Gemini] retrying transient failure", {
        model: PRIMARY_GEMINI_MODEL,
        retry: index + 1,
        delayMs,
        code: primaryResult.code,
      });
      await wait(delayMs);
      primaryResult = await requestGeminiModel(request, apiKey, PRIMARY_GEMINI_MODEL);
      if (primaryResult.ok) return primaryResult;
      if (primaryResult.code === "rate_limited") break;
      if (!isRetryable(primaryResult)) return primaryResult;
    }
  }

  for (const model of FALLBACK_GEMINI_MODELS) {
    console.warn("[Gemini] trying fallback model", {
      primaryModel: PRIMARY_GEMINI_MODEL,
      fallbackModel: model,
      code: primaryResult.code,
    });
    const fallbackResult = await requestGeminiModel(
      request,
      apiKey,
      model,
      FALLBACK_GEMINI_TIMEOUT_MS,
    );
    if (fallbackResult.ok) return fallbackResult;
    if (fallbackResult.code === "invalid_key") return fallbackResult;

    console.error("[Gemini] fallback model failed", {
      model,
      code: fallbackResult.code,
    });
  }

  return { ok: false, code: "busy" };
}

const QUICK_PRIMARY_TIMEOUT_MS = 8_000;
const QUICK_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const QUICK_FALLBACK_TIMEOUT_MS = 7_000;

type QuickModels = { primaryModel?: string; fallbackModel?: string };

/** 짧은 답이면 되는 요청(FAQ 챗봇)용: 빠른 flash-lite를 먼저, 실패하면 기본 모델. */
export const FAST_FIRST_MODELS: QuickModels = {
  primaryModel: QUICK_FALLBACK_MODEL,
  fallbackModel: PRIMARY_GEMINI_MODEL,
};

/**
 * 사용자가 화면에서 기다리는 요청용: 최대 두 번만 시도합니다.
 * 1) 기본 모델(primaryModel), 8초 제한
 * 2) 실패하거나 혼잡(429·503)·시간 초과면 바로 다른 모델(fallbackModel, 기본은 flash-lite)로 한 번, 7초 제한
 * API 키 문제는 다른 모델로 보내도 같으므로 다시 시도하지 않습니다.
 */
export async function requestGeminiJsonQuick(
  request: GeminiJsonRequest,
  { primaryModel = PRIMARY_GEMINI_MODEL, fallbackModel = QUICK_FALLBACK_MODEL }: QuickModels = {},
): Promise<GeminiJsonResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ok: false, code: "missing_key" };

  const primaryResult = await requestGeminiModel(
    request,
    apiKey,
    primaryModel,
    QUICK_PRIMARY_TIMEOUT_MS,
  );
  if (primaryResult.ok || primaryResult.code === "invalid_key") return primaryResult;

  console.warn("[Gemini] trying quick fallback model", {
    primaryModel,
    fallbackModel,
    code: primaryResult.code,
  });
  const fallbackResult = await requestGeminiModel(
    request,
    apiKey,
    fallbackModel,
    QUICK_FALLBACK_TIMEOUT_MS,
  );
  if (fallbackResult.ok || fallbackResult.code === "invalid_key") return fallbackResult;

  console.error("[Gemini] quick fallback model failed", {
    model: fallbackModel,
    code: fallbackResult.code,
  });
  return { ok: false, code: "busy" };
}

type GeminiJsonFailureCode =
  | "missing_key"
  | "invalid_key"
  | "rate_limited"
  | "timeout"
  | "unavailable"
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

const GEMINI_MODEL = "gemini-3.8-flash";
const GEMINI_TIMEOUT_MS = 45_000;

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

export async function requestGeminiJson({
  instructions,
  input,
  schema,
  maxOutputTokens,
}: GeminiJsonRequest): Promise<GeminiJsonResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ok: false, code: "missing_key" };

  const startedAt = Date.now();
  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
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
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      },
    );
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    if (timedOut) {
      console.warn("[Gemini] request timed out", {
        model: GEMINI_MODEL,
        timeoutMs: GEMINI_TIMEOUT_MS,
      });
    } else {
      console.error("[Gemini] request failed before receiving a response", {
        model: GEMINI_MODEL,
        errorName: error instanceof Error ? error.name : "unknown",
      });
    }
    return {
      ok: false,
      code: timedOut ? "timeout" : "unavailable",
    };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, code: response.ok ? "invalid_output" : "unavailable" };
  }

  if (!response.ok) {
    const apiError = isRecord(payload) && isRecord(payload.error) ? payload.error : null;
    console.error("[Gemini] API returned an error", {
      model: GEMINI_MODEL,
      httpStatus: response.status,
      apiStatus: apiError && typeof apiError.status === "string" ? apiError.status : undefined,
      apiCode: apiError && typeof apiError.code === "number" ? apiError.code : undefined,
      durationMs: Date.now() - startedAt,
    });
    if (response.status === 429 || isQuotaFailure(payload)) return { ok: false, code: "rate_limited" };
    if (response.status === 401 || response.status === 403) return { ok: false, code: "invalid_key" };
    return { ok: false, code: "unavailable" };
  }

  console.info("[Gemini] response received", {
    model: GEMINI_MODEL,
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

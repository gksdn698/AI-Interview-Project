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

  let response: Response;
  try {
    response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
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
          },
        }),
        signal: AbortSignal.timeout(45_000),
      },
    );
  } catch (error) {
    return {
      ok: false,
      code: error instanceof Error && error.name === "TimeoutError" ? "timeout" : "unavailable",
    };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, code: response.ok ? "invalid_output" : "unavailable" };
  }

  if (!response.ok) {
    if (response.status === 429 || isQuotaFailure(payload)) return { ok: false, code: "rate_limited" };
    if (response.status === 401 || response.status === 403) return { ok: false, code: "invalid_key" };
    return { ok: false, code: "unavailable" };
  }

  const outputText = getOutputText(payload);
  if (!outputText) return { ok: false, code: "invalid_output" };

  try {
    return { ok: true, value: JSON.parse(outputText) };
  } catch {
    return { ok: false, code: "invalid_output" };
  }
}

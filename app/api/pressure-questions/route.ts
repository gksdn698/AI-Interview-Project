import { isInterviewRole, isInterviewType } from "@/lib/interview-options";
import { requestGeminiJson } from "@/lib/gemini-json";

export const maxDuration = 250;

const SYSTEM_PROMPT = `너는 한국어 면접 질문을 설계하는 면접관이다.
선택된 직무와 면접 유형에 맞춰 압박면접에서 사용할 질문을 정확히 3개 만든다.
지원자의 답변이나 개인 정보가 주어지지 않았으므로 특정 경험을 했다고 가정하지 않는다.
질문은 근거, 책임, 우선순위, trade-off, 측정 결과를 설명하도록 도전적으로 묻되 모욕적이거나 위협적이지 않아야 한다.
차별적이거나 사생활을 캐묻는 질문, 특정 회사의 사실을 전제로 하는 질문은 만들지 않는다.
각 질문은 서로 다른 관점을 다루는 자연스러운 한국어 한 문장으로 작성한다.`;

const QUESTION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { text: { type: "string" } },
        required: ["text"],
      },
    },
  },
  required: ["questions"],
} as const;

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  let originMatches = false;
  try {
    originMatches = !!origin && new URL(origin).origin === new URL(request.url).origin;
  } catch {
    originMatches = false;
  }
  if (!originMatches) {
    return jsonResponse({ error: "요청 출처를 확인할 수 없어요. 페이지를 새로고침한 뒤 다시 시도해 주세요." }, 403);
  }

  let body: unknown;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 2000) {
      return jsonResponse({ error: "요청 내용이 너무 길어요." }, 413);
    }
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "요청 내용을 읽을 수 없어요. 다시 시도해 주세요." }, 400);
  }

  if (!isRecord(body) || !isInterviewRole(body.role) || !isInterviewType(body.type)) {
    return jsonResponse({ error: "직무와 면접 유형을 다시 선택해 주세요." }, 400);
  }

  const generated = await requestGeminiJson({
    instructions: SYSTEM_PROMPT,
    input: { role: body.role, interviewType: body.type },
    schema: QUESTION_SCHEMA,
    maxOutputTokens: 1024,
  });
  if (!generated.ok) {
    const errors = {
      missing_key: ["압박 질문을 만들려면 GEMINI_API_KEY를 서버 환경변수에 설정해야 해요.", 503],
      invalid_key: ["Gemini API 키를 확인해 주세요.", 500],
      rate_limited: ["지금 AI 서버가 혼잡해요, 잠시 후 다시 시도해 주세요", 503],
      timeout: ["지금 AI 서버가 혼잡해요, 잠시 후 다시 시도해 주세요", 503],
      service_unavailable: ["지금 AI 서버가 혼잡해요, 잠시 후 다시 시도해 주세요", 503],
      unavailable: ["지금 AI 서버가 혼잡해요, 잠시 후 다시 시도해 주세요", 503],
      busy: ["지금 AI 서버가 혼잡해요, 잠시 후 다시 시도해 주세요", 503],
      invalid_output: ["AI가 올바른 형식의 질문을 만들지 못했어요. 다시 시도해 주세요.", 502],
    } as const;
    const [message, status] = errors[generated.code];
    return jsonResponse({ error: message }, status);
  }

  const result = generated.value;
  if (!isRecord(result) || !Array.isArray(result.questions) || result.questions.length !== 3) {
    return jsonResponse({ error: "AI가 압박 질문 3개를 준비하지 못했어요. 다시 시도해 주세요." }, 502);
  }

  const questions: { id: string; text: string }[] = [];
  for (const [index, question] of result.questions.entries()) {
    if (
      !isRecord(question) ||
      typeof question.text !== "string" ||
      question.text.trim().length === 0 ||
      question.text.length > 300
    ) {
      return jsonResponse({ error: "AI가 올바른 형식의 질문을 만들지 못했어요. 다시 시도해 주세요." }, 502);
    }
    questions.push({ id: `ai-pressure-${index + 1}`, text: question.text.trim() });
  }

  return jsonResponse({ questions });
}

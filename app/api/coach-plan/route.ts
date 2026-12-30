import { COACH_FINISH, COACH_TOOLS, isCoachPlanRequest, parseCoachPlan, type CoachPlanResponse } from "@/lib/coach-plan";
import { requestGeminiJsonFast } from "@/lib/gemini-json";
import { aiFailureMessage } from "@/lib/user-error";

// flash-lite 5초 + 기본 모델 8초에 여유를 둡니다.
export const maxDuration = 30;

const SYSTEM_PROMPT = `너는 면접 코치 Agent의 다음 도구를 고르는 판단기다.
목표는 끝난 면접 1회에서 가장 약한 답변을 찾고, 다시 연습할 질문과 다음 행동을 제안하는 것이다.
입력에는 완료한 도구(completedTools), 답변별 질문 적합도·글자 수·말버릇 횟수(answers), 지난 기록 비교 가능 여부(canCompareHistory)만 있다.
아래 규칙으로 next에 도구 이름 하나 또는 "${COACH_FINISH}"를 고른다.
- analyze_speech: 말 습관 분석. 완료 목록에 없을 때만 고른다.
- generate_feedback: 답변별 피드백. 적합도(relevance)가 null이면 먼저 고른다.
- generate_follow_up: 재연습 질문 생성. 적합도가 "낮음" 또는 "보통"인 답변 중 글자 수가 10 이상인 것이 있을 때만 고른다. 모두 "높음"이면 고르지 않는다.
- compare_history: 지난 연습과 비교. canCompareHistory가 true일 때만 고른다.
- 이미 완료한 도구는 다시 고르지 않는다. 더 필요한 도구가 없으면 "${COACH_FINISH}"를 고른다.`;

const PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: { next: { type: "string", enum: [...COACH_TOOLS, COACH_FINISH] } },
  required: ["next"],
} as const;

const MAX_BODY_BYTES = 4_000;

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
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

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: "요청이 너무 커요. 다시 시도해 주세요." }, 413);
  }

  let body: unknown;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: "요청이 너무 커요. 다시 시도해 주세요." }, 413);
    }
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "요청 내용을 읽을 수 없어요. 다시 시도해 주세요." }, 400);
  }

  if (!isCoachPlanRequest(body)) {
    return jsonResponse({ error: "AI 코치 판단에 보낼 형식이 올바르지 않아요." }, 400);
  }

  const generated = await requestGeminiJsonFast({
    instructions: SYSTEM_PROMPT,
    input: body,
    schema: PLAN_SCHEMA,
    maxOutputTokens: 256,
  });
  if (!generated.ok) {
    const status =
      generated.code === "rate_limited"
        ? 429
        : generated.code === "invalid_key" || generated.code === "missing_key"
          ? 500
          : 503;
    return jsonResponse({ error: aiFailureMessage(generated.code) }, status);
  }

  const next = parseCoachPlan(generated.value);
  if (!next) {
    // 고른 값은 로그에 남기지 않습니다. 브라우저의 Agent는 기본 순서로 계속합니다.
    console.warn("[Coach] plan rejected: tool not in allow list");
    return jsonResponse({ error: "AI가 허용되지 않은 도구를 골라 거부했어요." }, 502);
  }
  return jsonResponse({ next } satisfies CoachPlanResponse);
}

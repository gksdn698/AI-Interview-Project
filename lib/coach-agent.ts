// 면접 코치 Agent. 목표 이해 → 계획 → 도구 선택 → 실행 → 관찰 → 재판단 → 종료를 반복합니다.
// 브라우저 API나 네트워크를 직접 쓰지 않고, 필요한 도구를 deps로 받습니다 (가짜 도구로 테스트 가능).
// - 허용 목록에 있고 지금 조건에 맞는 도구만 실행합니다. 게시·공유·저장·삭제 도구는 없습니다.
// - 도구 5회, 판단 3회, 60초, 같은 도구 재실행 1번을 넘지 않습니다.
//   결과 표시(show_coach_report)는 한도에 걸려도 마지막에 해야 하므로 도구 횟수에 넣지 않습니다.

import { countFillerWords, speedLabel, syllablesPerMinute, type FillerCounts } from "./analysis.ts";
import {
  COACH_FINISH,
  COACH_MAX_ANSWERS,
  parseCoachPlan,
  type CoachNext,
  type CoachPlanRequest,
  type CoachTool,
} from "./coach-plan.ts";
import { groundFillerWordAdvice } from "./feedback-grounding.ts";
import { isFeedbackResponse, type FeedbackResponse, type QuestionFeedback } from "./feedback.ts";
import { FOLLOW_UP_ANSWER_MIN, parseFollowUpOutput } from "./follow-up.ts";
import type { AnswerMode } from "./practice-records.ts";
import { toUserMessage } from "./user-error.ts";

export const COACH_LIMITS = { toolCalls: 5, planCalls: 3, timeMs: 60_000, callsPerTool: 2 } as const;
export type CoachLimits = { [K in keyof typeof COACH_LIMITS]: number };

export const COACH_NO_ANSWER = "답변을 먼저 해 주세요. 답변이 있어야 AI 코치를 실행할 수 있어요.";
export const COACH_TOO_LONG =
  "AI 코치에 보낼 답변이 너무 길어요. 답변당 5,000자, 전체 20,000자, 답변 10개 이내로 줄여 주세요.";
export const COACH_INSUFFICIENT =
  "정보 부족: 답변이 짧아 예시 답변을 만들지 않았어요. 실제로 겪은 일을 넣어 다시 답변해 주세요.";

export const TOOL_LABELS: Record<CoachTool | "show_coach_report", string> = {
  analyze_speech: "말 습관 분석",
  generate_feedback: "답변별 AI 피드백",
  generate_follow_up: "재연습 질문 만들기",
  compare_history: "지난 연습과 비교",
  show_coach_report: "코칭 결과 표시",
};

export type CoachAnswer = {
  questionId: string;
  question: string;
  answer: string;
  mode: AnswerMode;
  durationSec: number;
};

export type SpeechHabit = {
  questionId: string;
  mode: AnswerMode;
  /** 타이핑 답변이거나 2초 미만이면 null */
  spm: number | null;
  fillers: FillerCounts;
  fillerTotal: number;
};

/** 지난 음성 연습 1회의 요약 수치 (practice_sessions). */
export type PastSession = {
  createdAt: string;
  avgSpeedSpm: number | null;
  fillerCount: number;
  durationSec: number;
};

export type HistoryComparison = {
  date: string;
  speedChange: number | null;
  /** 1분당 말버릇 횟수: 지난번, 이번 */
  fillersPerMinute: { past: number; current: number } | null;
};

export type CoachStep = {
  phase: "목표 이해" | "계획" | "도구 선택" | "실행" | "관찰" | "재판단" | "종료";
  text: string;
  status: "running" | "done" | "skipped" | "failed";
};

export type CoachResult = {
  status: "success" | "partial" | "cancelled" | "blocked";
  stopReason: string | null;
  speech: SpeechHabit[];
  feedback: FeedbackResponse | null;
  priority: { answer: CoachAnswer; feedback: QuestionFeedback; insufficient: boolean } | null;
  practiceQuestion: { text: string; source: "ai" | "original" } | null;
  nextAction: string | null;
  history: HistoryComparison | null;
  notes: string[];
  steps: CoachStep[];
  toolCalls: CoachTool[];
  planCalls: number;
};

/** 도구 실패. retryable이면 같은 도구를 한 번 더 부를 수 있습니다 (응답 형식 오류 등). */
export class CoachToolError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable = false) {
    super(message);
    this.name = "CoachToolError";
    this.retryable = retryable;
  }
}

export type CoachDeps = {
  plan: (request: CoachPlanRequest, signal: AbortSignal) => Promise<unknown>;
  generateFeedback: (signal: AbortSignal) => Promise<unknown>;
  generateFollowUp: (target: CoachAnswer, signal: AbortSignal) => Promise<unknown>;
  compareHistory: (signal: AbortSignal) => Promise<PastSession | null>;
};

export type CoachInput = {
  answers: CoachAnswer[];
  existingFeedback?: FeedbackResponse | null;
  history: { available: true } | { available: false; reason: string };
};

type CoachOptions = {
  signal?: AbortSignal;
  onSteps?: (steps: CoachStep[]) => void;
  limits?: Partial<CoachLimits>;
};

export function checkCoachInput(answers: readonly CoachAnswer[]): string | null {
  if (!answers.some((item) => item.answer.trim())) return COACH_NO_ANSWER;
  const total = answers.reduce((sum, item) => sum + item.question.length + item.answer.length, 0);
  const tooLong =
    answers.length > COACH_MAX_ANSWERS ||
    total > 20_000 ||
    answers.some((item) => item.answer.length > 5000 || item.question.length > 500);
  return tooLong ? COACH_TOO_LONG : null;
}

export function isInsufficient(answer: string): boolean {
  return answer.trim().length < FOLLOW_UP_ANSWER_MIN;
}

export function analyzeSpeech(answers: readonly CoachAnswer[]): SpeechHabit[] {
  return answers.map(({ questionId, answer, mode, durationSec }) => {
    const fillers = countFillerWords(answer);
    return {
      questionId,
      mode,
      spm: mode === "voice" ? syllablesPerMinute(answer, durationSec) : null,
      fillers,
      fillerTotal: Object.values(fillers).reduce((sum, count) => sum + count, 0),
    };
  });
}

// 합격 예측이나 점수로 단정하는 문장. "합격 후 계획"처럼 판정이 아닌 표현은 건드리지 않습니다.
const VERDICT =
  /불합격|합격\s*(입니다|이에요|예요|이다|할 것|할 수|하실|하셨|했|가능성|확률|률|수준|을 축하|권)|\d+\s*점\s*(입니다|이에요|예요|만점|을 드|드립)|\d+\s*\/\s*10{1,2}(?!\d)/;

export function hasVerdict(text: string): boolean {
  return VERDICT.test(text);
}

function dropVerdicts(text: string, fallback: string): string {
  if (!hasVerdict(text)) return text;
  const kept = text
    .split(/(?<=[.!?。])\s+|\n+/)
    .filter((sentence) => !hasVerdict(sentence))
    .join(" ")
    .trim();
  return kept || fallback;
}

/** 피드백이 모든 답변과 하나씩 연결됐는지 확인하고, 근거 없는 말버릇 지적·합격 판정·지어낸 예시를 걸러 냅니다. */
export function observeFeedback(value: unknown, answers: readonly CoachAnswer[]): FeedbackResponse | null {
  if (!isFeedbackResponse(value) || value.items.length !== answers.length) return null;
  const byId = new Map(value.items.map((item) => [item.questionId, item]));
  const items: QuestionFeedback[] = [];
  for (const { questionId, answer } of answers) {
    const item = byId.get(questionId);
    if (!item) return null;
    const clean = (text: string) => dropVerdicts(text, "합격 여부나 점수는 판단하지 않아요.");
    items.push({
      ...item,
      assessment: clean(item.assessment),
      strengths: item.strengths.map(clean),
      missingPoints: item.missingPoints.map(clean),
      fillerWordAdvice: clean(groundFillerWordAdvice(item.fillerWordAdvice, answer)),
      nextStep: dropVerdicts(item.nextStep, "답변의 근거가 되는 경험을 한 문장 더 넣어 다시 말해 보세요."),
      rewrittenAnswer: isInsufficient(answer)
        ? COACH_INSUFFICIENT
        : dropVerdicts(item.rewrittenAnswer, "합격 여부나 점수가 들어 있어 예시 답변을 표시하지 않았어요."),
    });
  }
  return { summary: dropVerdicts(value.summary, "아래 답변별 피드백을 확인해 주세요."), items };
}

const RANK = { 낮음: 0, 보통: 1, 높음: 2 } as const;

/** 가장 약한 답변: 적합도 낮음 > 보통, 같으면 빠진 내용이 많은 답변. 모두 높음이면 null. 10자 미만은 낮음으로 봅니다. */
export function pickPriority(answers: readonly CoachAnswer[], feedback: FeedbackResponse): CoachResult["priority"] {
  const candidates = answers.flatMap((answer) => {
    const item = feedback.items.find(({ questionId }) => questionId === answer.questionId);
    if (!item) return [];
    const insufficient = isInsufficient(answer.answer);
    const rank = insufficient ? RANK["낮음"] : RANK[item.relevance];
    return rank === RANK["높음"] ? [] : [{ answer, feedback: item, insufficient, rank }];
  });
  candidates.sort((a, b) => a.rank - b.rank || b.feedback.missingPoints.length - a.feedback.missingPoints.length);
  const top = candidates[0];
  return top ? { answer: top.answer, feedback: top.feedback, insufficient: top.insufficient } : null;
}

export function buildHistoryComparison(answers: readonly CoachAnswer[], past: PastSession): HistoryComparison {
  const voice = answers.filter(({ mode, durationSec }) => mode === "voice" && durationSec > 0);
  const habits = analyzeSpeech(voice);
  const speeds = habits.flatMap(({ spm }) => (spm === null ? [] : [spm]));
  const average = speeds.length ? Math.round(speeds.reduce((sum, spm) => sum + spm, 0) / speeds.length) : null;
  const seconds = voice.reduce((sum, { durationSec }) => sum + durationSec, 0);
  const perMinute = (count: number, sec: number) => Math.round((count / (sec / 60)) * 10) / 10;
  return {
    date: past.createdAt,
    speedChange: average !== null && past.avgSpeedSpm !== null ? average - past.avgSpeedSpm : null,
    fillersPerMinute:
      seconds > 0 && past.durationSec > 0
        ? {
            past: perMinute(past.fillerCount, past.durationSec),
            current: perMinute(
              habits.reduce((sum, { fillerTotal }) => sum + fillerTotal, 0),
              seconds,
            ),
          }
        : null,
  };
}

/** 말 습관만으로 정하는 다음 행동 (모든 답변이 "높음"이거나 AI 피드백이 없을 때). */
export function speechAction(speech: readonly SpeechHabit[]): string {
  const totals = new Map<string, number>();
  for (const { fillers } of speech) {
    for (const [word, count] of Object.entries(fillers)) totals.set(word, (totals.get(word) ?? 0) + count);
  }
  const [word, count] = [...totals].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  if (count >= 2) {
    const name = word === "반복어" ? "같은 단어 반복이" : `‘${word}’ 표현이`;
    return `${name} ${count}회 나왔어요. 그 자리에서 잠깐 멈춘 뒤 이어 말하는 연습을 해 보세요.`;
  }
  const odd = speech.map(({ spm }) => speedLabel(spm)).find((label) => label === "빠름" || label === "느림");
  if (odd === "빠름") return "말 속도가 빠른 답변이 있어요. 문장이 끝날 때마다 한 박자 쉬며 다시 말해 보세요.";
  if (odd === "느림") return "말 속도가 느린 답변이 있어요. 핵심 문장을 먼저 정하고 이어서 말해 보세요.";
  return "같은 질문에 핵심을 먼저 말하고, 경험과 결과를 이어 1분 안에 다시 답해 보세요.";
}

export async function runCoachAgent(
  input: CoachInput,
  deps: CoachDeps,
  options: CoachOptions = {},
): Promise<CoachResult> {
  const limits: CoachLimits = { ...COACH_LIMITS, ...options.limits };
  const answers = input.answers.filter(({ answer }) => answer.trim());
  const result: CoachResult = {
    status: "partial",
    stopReason: null,
    speech: [],
    feedback: null,
    priority: null,
    practiceQuestion: null,
    nextAction: null,
    history: null,
    notes: [],
    steps: [],
    toolCalls: [],
    planCalls: 0,
  };

  const publish = () => options.onSteps?.(result.steps.map((step) => ({ ...step })));
  const addStep = (phase: CoachStep["phase"], text: string, status: CoachStep["status"] = "done") => {
    const step: CoachStep = { phase, text, status };
    result.steps.push(step);
    publish();
    return step;
  };
  const updateStep = (step: CoachStep, status: CoachStep["status"], text = step.text) => {
    step.status = status;
    step.text = text;
    publish();
  };

  // 1. 목표 이해: 필수 입력 확인. 통과하지 못하면 아무 도구도 부르지 않습니다.
  const problem = checkCoachInput(answers);
  if (problem) {
    addStep("목표 이해", problem, "failed");
    return { ...result, status: "blocked", stopReason: problem };
  }
  addStep("목표 이해", `답변 ${answers.length}개에서 가장 약한 답변과 다음 연습을 찾아요.`);

  // 시간 제한과 사용자 취소를 하나로 묶어 모든 도구에 넘깁니다.
  const controller = new AbortController();
  let abortedBy: "deadline" | "user" | null = null;
  const stop = (by: "deadline" | "user") => {
    abortedBy ??= by;
    controller.abort();
  };
  const onUserAbort = () => stop("user");
  if (options.signal?.aborted) onUserAbort();
  options.signal?.addEventListener("abort", onUserAbort, { once: true });
  const timer = setTimeout(() => stop("deadline"), limits.timeMs);
  const aborted = new Promise<never>((_, reject) => {
    const fail = () => reject(new Error("aborted"));
    if (controller.signal.aborted) fail();
    else controller.signal.addEventListener("abort", fail, { once: true });
  });
  aborted.catch(() => {});
  // 도구가 취소 신호를 무시해도 여기서 기다림을 끝냅니다.
  const guarded = <T>(run: () => Promise<T>): Promise<T> =>
    controller.signal.aborted ? aborted : Promise.race([run(), aborted]);

  const done = new Set<CoachTool>();
  const gaveUp = new Set<CoachTool>();
  let aiStopReason: string | null = null;
  let useAiPlan = true;

  const setFeedback = (feedback: FeedbackResponse) => {
    result.feedback = feedback;
    result.priority = pickPriority(answers, feedback);
    done.add("generate_feedback");
  };

  // 2. 계획
  if (input.existingFeedback) {
    const reused = observeFeedback(input.existingFeedback, answers);
    if (reused) setFeedback(reused);
  }
  addStep(
    "계획",
    [
      "말 습관 분석",
      result.feedback ? "이미 받은 AI 피드백 사용" : "AI 피드백",
      "필요하면 재연습 질문",
      ...(input.history.available ? ["지난 연습 비교"] : []),
    ].join(" → "),
  );
  if (!input.history.available) {
    result.notes.push(input.history.reason);
    addStep("계획", `지난 연습 비교 생략: ${input.history.reason}`, "skipped");
  }

  /** 지금 조건에 맞는 도구를 기본 순서대로 (run_default_order). */
  const runnable = (): CoachTool[] => {
    const tools: CoachTool[] = [];
    const open = (tool: CoachTool) => !done.has(tool) && !gaveUp.has(tool);
    if (open("analyze_speech")) return ["analyze_speech"];
    if (!aiStopReason) {
      if (open("generate_feedback")) tools.push("generate_feedback");
      if (result.priority && !result.priority.insufficient && open("generate_follow_up")) {
        tools.push("generate_follow_up");
      }
    }
    if (input.history.available && open("compare_history")) tools.push("compare_history");
    return tools;
  };

  const chooseNext = async (candidates: CoachTool[]): Promise<CoachNext> => {
    const fallback = candidates[0];
    const phase = result.planCalls === 0 ? "도구 선택" : "재판단";
    // 말 습관 분석은 항상 먼저 하므로 AI에게 묻지 않습니다.
    if (fallback === "analyze_speech" || !useAiPlan || result.planCalls >= limits.planCalls) {
      addStep("도구 선택", `기본 순서: ${TOOL_LABELS[fallback]}`);
      return fallback;
    }

    const step = addStep(phase, "다음에 할 일을 AI가 고르고 있어요.", "running");
    result.planCalls += 1;
    let next: CoachNext | null;
    try {
      const response = await guarded(() =>
        deps.plan(
          {
            completedTools: [...done],
            answers: answers.map(({ questionId, answer }, index) => ({
              relevance: result.feedback?.items.find((item) => item.questionId === questionId)?.relevance ?? null,
              length: answer.trim().length,
              fillerCount: result.speech[index]?.fillerTotal ?? 0,
            })),
            canCompareHistory: input.history.available,
          },
          controller.signal,
        ),
      );
      next = parseCoachPlan(response);
    } catch (error) {
      if (controller.signal.aborted) {
        updateStep(step, "failed", "다음 도구 판단을 중단했어요.");
        throw new Error("aborted");
      }
      useAiPlan = false;
      updateStep(step, "failed", `${toUserMessage(error, "AI 판단을 쓸 수 없어요.")} 기본 순서로 진행: ${TOOL_LABELS[fallback]}`);
      return fallback;
    }

    if (next === null) {
      useAiPlan = false;
      updateStep(step, "failed", `허용 목록에 없는 도구를 골라 거부하고 기본 순서로 진행: ${TOOL_LABELS[fallback]}`);
      return fallback;
    }
    // 지난 기록 비교만 AI 판단으로 생략할 수 있습니다. 피드백과 재연습 질문은 조건에 맞으면 꼭 합니다.
    if (next === COACH_FINISH && fallback === "compare_history") {
      updateStep(step, "done", "AI 판단: 종료");
      return COACH_FINISH;
    }
    if (next !== COACH_FINISH && candidates.includes(next)) {
      updateStep(step, "done", `AI 판단: ${TOOL_LABELS[next]}`);
      return next;
    }
    const chosen = next === COACH_FINISH ? "종료" : TOOL_LABELS[next];
    updateStep(step, "failed", `AI가 고른 '${chosen}'은(는) 지금 조건에 맞지 않아 기본 순서로 진행: ${TOOL_LABELS[fallback]}`);
    return fallback;
  };

  /** 도구 하나를 실행하고 결과를 관찰(검증)합니다. 돌려주는 글은 관찰 단계에 표시합니다. */
  const execute = async (tool: CoachTool): Promise<string> => {
    switch (tool) {
      case "analyze_speech": {
        result.speech = analyzeSpeech(answers);
        const total = result.speech.reduce((sum, { fillerTotal }) => sum + fillerTotal, 0);
        return `말버릇 후보 ${total}회, 말 속도 측정 ${result.speech.filter(({ spm }) => spm !== null).length}개`;
      }
      case "generate_feedback": {
        const feedback = observeFeedback(await guarded(() => deps.generateFeedback(controller.signal)), answers);
        if (!feedback) throw new CoachToolError("AI 피드백을 질문별로 연결하지 못했어요. 다시 요청해 주세요.", true);
        setFeedback(feedback);
        if (!result.priority) return "모든 답변의 적합도가 높음";
        return result.priority.insufficient
          ? "내용이 부족한 답변 확인. 원래 질문으로 다시 연습하도록 안내"
          : `가장 약한 답변 확인 (적합도 ${result.priority.feedback.relevance})`;
      }
      case "generate_follow_up": {
        const target = result.priority!.answer;
        const question = parseFollowUpOutput(await guarded(() => deps.generateFollowUp(target, controller.signal)));
        if (!question || hasVerdict(question)) {
          throw new CoachToolError("재연습 질문의 형식이 올바르지 않아요.", true);
        }
        result.practiceQuestion = { text: question, source: "ai" };
        return "재연습 질문 1개 확인 (5~200자)";
      }
      case "compare_history": {
        const past = await guarded(() => deps.compareHistory(controller.signal));
        if (!past) {
          result.notes.push("비교할 기록 없음: 저장된 지난 음성 연습이 없어요.");
          return "비교할 기록 없음";
        }
        result.history = buildHistoryComparison(answers, past);
        return "지난 음성 연습 1회와 비교 완료";
      }
    }
  };

  // 3. 도구 선택 → 실행 → 관찰 → 재판단 반복
  try {
    for (let candidates = runnable(); candidates.length > 0; candidates = runnable()) {
      if (controller.signal.aborted) break;
      if (result.toolCalls.length >= limits.toolCalls) {
        result.stopReason = `도구 실행 한도(${limits.toolCalls}회)에 도달해 멈췄어요. 완료한 결과만 보여 드려요.`;
        break;
      }
      const next = await chooseNext(candidates);
      if (next === COACH_FINISH) {
        result.notes.push("AI 판단으로 지난 연습 비교를 생략했어요.");
        break;
      }

      result.toolCalls.push(next);
      const calls = result.toolCalls.filter((tool) => tool === next).length;
      const step = addStep("실행", `${TOOL_LABELS[next]}${calls > 1 ? " (재실행)" : ""}`, "running");
      try {
        const observation = await execute(next);
        done.add(next);
        updateStep(step, "done");
        addStep("관찰", observation);
      } catch (error) {
        updateStep(step, "failed");
        if (controller.signal.aborted) break;
        const message = toUserMessage(error, `${TOOL_LABELS[next]}을(를) 하지 못했어요.`);
        const retry = error instanceof CoachToolError && error.retryable && calls < limits.callsPerTool;
        addStep("관찰", retry ? `${message} 한 번 더 시도해요.` : message, "failed");
        if (retry) continue;
        gaveUp.add(next);
        if (next === "generate_feedback") {
          // 서버가 대체 모델까지 써 본 뒤의 실패이므로 AI 단계를 모두 멈춥니다.
          aiStopReason = message;
          useAiPlan = false;
        } else {
          result.notes.push(`${TOOL_LABELS[next]} 실패: ${message}`);
        }
      }
    }
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onUserAbort);
  }

  // 4. 종료: 완료한 결과로 우선 보완점과 다음 행동을 정합니다.
  if (result.feedback) {
    if (!result.priority) {
      result.notes.push("모든 답변의 적합도가 높음이라 재연습 질문을 생략했어요.");
    } else if (!result.practiceQuestion) {
      result.practiceQuestion = { text: result.priority.answer.question, source: "original" };
    }
  }
  if (result.priority?.insufficient) {
    result.nextAction = "답변 내용이 부족해요. 원래 질문에 실제로 겪은 상황, 내가 한 일, 결과를 한 문장씩 넣어 다시 답해 보세요.";
  } else if (result.priority) {
    result.nextAction = result.priority.feedback.nextStep;
  } else if (result.speech.length) {
    result.nextAction = speechAction(result.speech);
  }

  // stop()은 콜백에서 바뀌므로 타입 추론이 null로 좁혀지지 않게 다시 읽습니다.
  const by = abortedBy as "deadline" | "user" | null;
  if (by === "user") {
    result.status = "cancelled";
    result.stopReason = "취소했어요. 완료한 결과만 보여 드려요.";
  } else if (by === "deadline") {
    result.stopReason = `실행 시간 한도(${Math.round(limits.timeMs / 1000)}초)에 도달해 멈췄어요. 완료한 결과만 보여 드려요.`;
  } else if (!result.stopReason) {
    result.stopReason = aiStopReason;
  }
  if (!result.stopReason && result.feedback && result.nextAction) result.status = "success";
  addStep("종료", result.stopReason ?? "코칭 결과를 표시해요.", result.stopReason ? "failed" : "done");
  return result;
}

const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);

export function describeHistory(history: HistoryComparison): string {
  const date = new Date(history.date).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
  const parts = [
    history.speedChange === null ? null : `말 속도 ${signed(history.speedChange)}음절/분`,
    history.fillersPerMinute === null
      ? null
      : `1분당 말버릇 ${history.fillersPerMinute.past}회 → ${history.fillersPerMinute.current}회`,
  ].filter((part) => part !== null);
  return `${date} 연습과 비교: ${parts.length ? parts.join(", ") : "비교할 수 있는 수치가 없어요"}`;
}

export function describeSpeech(habit: SpeechHabit): string {
  const speed =
    habit.spm !== null
      ? `${habit.spm}음절/분 (${speedLabel(habit.spm)})`
      : habit.mode === "voice"
        ? "말 속도 측정 불가"
        : "타이핑 답변 (말 속도 계산 안 함)";
  const fillers = Object.entries(habit.fillers)
    .filter(([, count]) => count > 0)
    .map(([word, count]) => `${word} ${count}회`);
  return `${speed} · 말버릇 ${fillers.length ? fillers.join(", ") : "없음"}`;
}

/** 복사용 글. */
export function coachReportText(result: CoachResult, answers: readonly CoachAnswer[]): string {
  const numberOf = (questionId: string) => answers.findIndex((item) => item.questionId === questionId) + 1;
  const lines = ["[AI 코치 결과] 참고용 피드백이며 합격 여부를 판단하지 않아요."];
  if (result.stopReason) lines.push(`중단 이유: ${result.stopReason}`);
  if (result.priority) {
    lines.push(
      "",
      "■ 우선 보완할 답변",
      `질문: ${result.priority.answer.question}`,
      `내 답변: ${result.priority.answer.answer}`,
      `근거: 적합도 ${result.priority.feedback.relevance}, ${result.priority.feedback.assessment}`,
      ...result.priority.feedback.missingPoints.map((point) => `- 빠진 내용: ${point}`),
    );
  }
  if (result.practiceQuestion) lines.push("", "■ 재연습 질문", result.practiceQuestion.text);
  if (result.nextAction) lines.push("", "■ 다음 행동", result.nextAction);
  if (result.speech.length) {
    lines.push("", "■ 말 습관");
    for (const habit of result.speech) lines.push(`${numberOf(habit.questionId)}번 답변: ${describeSpeech(habit)}`);
  }
  if (result.feedback) {
    lines.push("", "■ 답변별 피드백", result.feedback.summary);
    result.feedback.items.forEach((item) =>
      lines.push(`${numberOf(item.questionId)}번 답변 (적합도 ${item.relevance}): ${item.assessment} / 다음 행동: ${item.nextStep}`),
    );
  }
  if (result.history) lines.push("", "■ 지난 연습 비교", describeHistory(result.history));
  if (result.notes.length) lines.push("", ...result.notes.map((note) => `※ ${note}`));
  return lines.join("\n");
}

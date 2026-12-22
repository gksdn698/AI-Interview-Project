import { countFillerWords, syllablesPerMinute, type FillerCounts } from "./analysis.ts";
import type { FeedbackResponse, QuestionFeedback } from "./feedback.ts";
import type { InterviewMode, InterviewRole, InterviewType } from "./interview-options.ts";

export type AnswerMode = "voice" | "text";

type PracticeRecordQuestion = {
  id: string;
  text: string;
};

type PracticeRecordInput = {
  role: InterviewRole;
  type: InterviewType;
  mode: InterviewMode;
  questions: readonly PracticeRecordQuestion[];
  answers: readonly string[];
  answerModes: readonly AnswerMode[];
  speechDurations: readonly number[];
  includeMetrics: boolean;
  includeContent: boolean;
  feedback?: FeedbackResponse | null;
};

export type PracticeSessionSummary = {
  role: InterviewRole;
  interview_type: InterviewType;
  mode: InterviewMode;
  question_count: number;
  avg_speed_spm: number | null;
  total_filler_count: number | null;
  total_duration_sec: number | null;
  ai_feedback_summary: string | null;
};

export type PracticeRecord = {
  question_order: number;
  question_id: string | null;
  question_text: string | null;
  answer_text: string | null;
  feedback: QuestionFeedback | null;
  answer_mode: AnswerMode;
  speed_spm: number | null;
  filler_counts: FillerCounts | null;
  filler_total: number | null;
  duration_sec: number | null;
  relevance: QuestionFeedback["relevance"] | null;
};

export const NO_ANSWER_MESSAGE = "답변이 하나도 없어 연습 기록을 저장하지 않았어요.";

/** 저장할 답변이 하나라도 있는지. 비어 있으면 연습 기록을 만들지 않는다. */
export function hasAnyAnswer(answers: readonly string[]): boolean {
  return answers.some((answer) => answer.trim().length > 0);
}

export function buildPracticeRecordPayload(input: PracticeRecordInput): {
  session: PracticeSessionSummary;
  records: PracticeRecord[];
} {
  if (input.questions.length < 1 || input.questions.length > 20) {
    throw new Error("연습 기록의 질문 수가 올바르지 않아요.");
  }

  const feedbackByQuestion = new Map(
    input.feedback?.items.map((item) => [item.questionId, item]) ?? [],
  );
  const records = input.questions.flatMap((question, index): PracticeRecord[] => {
    const answer = input.answers[index]?.trim() ?? "";
    if (!answer) return [];
    if (
      input.includeContent &&
      (question.text.trim().length === 0 || question.text.length > 500 || answer.length > 5000)
    ) {
      throw new Error("질문 또는 답변이 저장 가능한 길이를 넘었어요.");
    }

    const answerMode = input.answerModes[index] ?? "text";
    const feedback = feedbackByQuestion.get(question.id) ?? null;
    const duration = input.speechDurations[index] ?? 0;
    const durationSec =
      input.includeMetrics && answerMode === "voice" && Number.isFinite(duration) && duration > 0
        ? Math.round(duration * 10) / 10
        : null;
    const speed = input.includeMetrics && answerMode === "voice" ? syllablesPerMinute(answer, duration) : null;
    const speedSpm = speed !== null && speed <= 1000 ? speed : null;
    const fillerCounts =
      input.includeMetrics && answerMode === "voice" ? countFillerWords(answer) : null;
    const fillerTotal =
      fillerCounts === null
        ? null
        : Object.values(fillerCounts).reduce((total, count) => total + count, 0);

    return [
      {
        question_order: index + 1,
        question_id: input.mode === "pressure" ? null : question.id,
        question_text: input.includeContent ? question.text : null,
        answer_text: input.includeContent ? answer : null,
        feedback: input.includeContent ? feedback : null,
        answer_mode: answerMode,
        speed_spm: speedSpm,
        filler_counts: fillerCounts,
        filler_total: fillerTotal,
        duration_sec: durationSec,
        relevance: input.includeMetrics ? feedback?.relevance ?? null : null,
      },
    ];
  });

  if (records.length === 0) {
    throw new Error(NO_ANSWER_MESSAGE);
  }

  const voiceRecords = records.filter((record) => record.answer_mode === "voice");
  const measuredSpeeds = voiceRecords.flatMap((record) =>
    record.speed_spm === null ? [] : [record.speed_spm],
  );
  const totalDuration = voiceRecords.reduce(
    (total, record) => total + (record.duration_sec ?? 0),
    0,
  );

  return {
    session: {
      role: input.role,
      interview_type: input.type,
      mode: input.mode,
      question_count: input.questions.length,
      ai_feedback_summary: input.includeContent ? input.feedback?.summary ?? null : null,
      avg_speed_spm: measuredSpeeds.length
        ? Math.round(measuredSpeeds.reduce((total, speed) => total + speed, 0) / measuredSpeeds.length)
        : null,
      total_filler_count: input.includeMetrics && voiceRecords.length
        ? voiceRecords.reduce((total, record) => total + (record.filler_total ?? 0), 0)
        : null,
      total_duration_sec: input.includeMetrics && voiceRecords.length
        ? Math.round(totalDuration * 10) / 10
        : null,
    },
    records,
  };
}

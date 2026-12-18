import { countFillerWords, syllablesPerMinute, type FillerCounts } from "./analysis.ts";
import type { InterviewMode, InterviewRole, InterviewType } from "./interview-options.ts";

export type AnswerMode = "voice" | "text";

type PracticeRecordQuestion = {
  id: string;
};

type PracticeRecordInput = {
  role: InterviewRole;
  type: InterviewType;
  mode: InterviewMode;
  questions: readonly PracticeRecordQuestion[];
  answers: readonly string[];
  answerModes: readonly AnswerMode[];
  speechDurations: readonly number[];
};

export type PracticeSessionSummary = {
  role: InterviewRole;
  interview_type: InterviewType;
  mode: InterviewMode;
  question_count: number;
  avg_speed_spm: number | null;
  total_filler_count: number | null;
  total_duration_sec: number | null;
};

export type PracticeRecord = {
  question_order: number;
  question_id: string | null;
  answer_mode: AnswerMode;
  speed_spm: number | null;
  filler_counts: FillerCounts | null;
  filler_total: number | null;
  duration_sec: number | null;
  relevance: null;
};

export function buildPracticeRecordPayload(input: PracticeRecordInput): {
  session: PracticeSessionSummary;
  records: PracticeRecord[];
} {
  if (input.questions.length < 1 || input.questions.length > 20) {
    throw new Error("연습 기록의 질문 수가 올바르지 않아요.");
  }

  const records = input.questions.flatMap((question, index): PracticeRecord[] => {
    const answer = input.answers[index]?.trim() ?? "";
    if (!answer) return [];

    const answerMode = input.answerModes[index] ?? "text";
    if (answerMode === "text") {
      return [
        {
          question_order: index + 1,
          question_id: input.mode === "pressure" ? null : question.id,
          answer_mode: answerMode,
          speed_spm: null,
          filler_counts: null,
          filler_total: null,
          duration_sec: null,
          relevance: null,
        },
      ];
    }

    const duration = input.speechDurations[index] ?? 0;
    const durationSec =
      Number.isFinite(duration) && duration > 0 ? Math.round(duration * 10) / 10 : null;
    const speed = syllablesPerMinute(answer, duration);
    const speedSpm = speed !== null && speed <= 1000 ? speed : null;
    const fillerCounts = countFillerWords(answer);

    return [
      {
        question_order: index + 1,
        question_id: input.mode === "pressure" ? null : question.id,
        answer_mode: answerMode,
        speed_spm: speedSpm,
        filler_counts: fillerCounts,
        filler_total: Object.values(fillerCounts).reduce((total, count) => total + count, 0),
        duration_sec: durationSec,
        relevance: null,
      },
    ];
  });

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
      avg_speed_spm: measuredSpeeds.length
        ? Math.round(measuredSpeeds.reduce((total, speed) => total + speed, 0) / measuredSpeeds.length)
        : null,
      total_filler_count: voiceRecords.length
        ? voiceRecords.reduce((total, record) => total + (record.filler_total ?? 0), 0)
        : null,
      total_duration_sec: voiceRecords.length ? Math.round(totalDuration * 10) / 10 : null,
    },
    records,
  };
}

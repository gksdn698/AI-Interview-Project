import questionBank from "@/data/questions.json";
import type { InterviewRole, InterviewType } from "@/lib/interview-options";

export {
  isInterviewMode,
  isInterviewRole,
  isInterviewType,
  interviewTypes,
  roles,
} from "@/lib/interview-options";
export type { InterviewMode, InterviewRole, InterviewType } from "@/lib/interview-options";

type QuestionRecord = (typeof questionBank.questions)[number];

export type InterviewQuestion = Omit<QuestionRecord, "role" | "type"> & {
  role: InterviewRole;
  type: InterviewType;
};

export function getQuestions(
  role: InterviewRole,
  type: InterviewType,
): InterviewQuestion[] {
  return questionBank.questions
    .filter((question) => question.role === role && question.type === type)
    .map((question) => ({ ...question, role, type }));
}

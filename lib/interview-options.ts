export const PRESSURE_QUESTIONS_STORAGE_KEY = "take2-pressure-custom-questions";

export const roles = [
  { value: "개발", label: "개발" },
  { value: "PM", label: "프로덕트 매니저 (PM)" },
  { value: "디자인", label: "디자인" },
] as const;

export const interviewTypes = [
  { value: "인성", label: "인성 면접" },
  { value: "직무", label: "직무 면접" },
] as const;

export type InterviewRole = (typeof roles)[number]["value"];
export type InterviewType = (typeof interviewTypes)[number]["value"];
export type InterviewMode = "standard" | "pressure";

export function isInterviewRole(value: unknown): value is InterviewRole {
  return typeof value === "string" && roles.some((role) => role.value === value);
}

export function isInterviewType(value: unknown): value is InterviewType {
  return typeof value === "string" && interviewTypes.some((type) => type.value === value);
}

export function isInterviewMode(value: unknown): value is InterviewMode {
  return value === "standard" || value === "pressure";
}

/** 커뮤니티 면접 후기의 질문으로 연습할 때, 질문을 현재 탭에 잠시 넘겨 두는 키. */
export const CUSTOM_QUESTIONS_STORAGE_KEY = "take2-custom-questions";
/** 후기 질문의 id 앞부분. 준비된 질문 은행의 id가 아니므로 연습 기록에 question_id로 저장하지 않습니다. */
export const CUSTOM_QUESTION_ID_PREFIX = "custom-";

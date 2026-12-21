// 자주 묻는 질문(FAQ)의 규칙. /faq 화면과 FAQ 챗봇(버튼으로 고르는 방식)이 함께 씁니다.
// FAQ 칸 규칙은 supabase/migrations/20261221000500_faqs.sql과 같게 유지합니다.

export const FAQ_CATEGORIES = ["이용 방법", "면접 연습", "AI 피드백", "계정·개인정보", "커뮤니티"] as const;
export type FaqCategory = (typeof FAQ_CATEGORIES)[number];

export const FAQ_QUESTION_MAX = 200;
export const FAQ_ANSWER_MAX = 2000;
export const FAQ_SORT_MAX = 9999;
export type Faq = {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
};

export type FaqInput = Omit<Faq, "id">;
export type FaqField = keyof FaqInput;
export type FaqErrors = Partial<Record<FaqField, string>>;

export function isFaqCategory(value: unknown): value is FaqCategory {
  return typeof value === "string" && (FAQ_CATEGORIES as readonly string[]).includes(value);
}

export function validateFaq(input: FaqInput): FaqErrors {
  const errors: FaqErrors = {};
  const question = input.question.trim();
  const answer = input.answer.trim();

  if (!isFaqCategory(input.category)) errors.category = "분류를 골라 주세요.";

  if (!question) errors.question = "질문을 입력해 주세요.";
  else if (question.length > FAQ_QUESTION_MAX) errors.question = `질문은 ${FAQ_QUESTION_MAX}자까지 쓸 수 있어요.`;

  if (!answer) errors.answer = "답변을 입력해 주세요.";
  else if (answer.length > FAQ_ANSWER_MAX) {
    errors.answer = `답변은 ${FAQ_ANSWER_MAX.toLocaleString("ko-KR")}자까지 쓸 수 있어요.`;
  }

  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0 || input.sortOrder > FAQ_SORT_MAX) {
    errors.sortOrder = `순서는 0~${FAQ_SORT_MAX} 사이 정수로 적어 주세요.`;
  }
  return errors;
}

export function toFaqRow(input: FaqInput) {
  return {
    category: input.category,
    question: input.question.trim(),
    answer: input.answer.trim(),
    sort_order: input.sortOrder,
    is_published: input.isPublished,
  };
}

/** DB 행을 Faq로. 형식이 맞지 않으면 null. */
export function parseFaq(row: unknown): Faq | null {
  if (typeof row !== "object" || row === null) return null;
  const r = row as Record<string, unknown>;
  if (
    typeof r.id !== "string" ||
    !isFaqCategory(r.category) ||
    typeof r.question !== "string" ||
    typeof r.answer !== "string" ||
    typeof r.sort_order !== "number"
  ) {
    return null;
  }
  return {
    id: r.id,
    category: r.category,
    question: r.question,
    answer: r.answer,
    sortOrder: r.sort_order,
    isPublished: r.is_published !== false,
  };
}

export const FAQ_COLUMNS = "id, category, question, answer, sort_order, is_published";

/** 분류 순서대로, 분류 안에서는 순서 번호대로 묶습니다. 빈 분류는 뺍니다. */
export function groupFaqs(faqs: readonly Faq[]): { category: FaqCategory; faqs: Faq[] }[] {
  return FAQ_CATEGORIES.map((category) => ({
    category,
    faqs: faqs
      .filter((faq) => faq.category === category)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.question.localeCompare(b.question, "ko")),
  })).filter((group) => group.faqs.length > 0);
}

/** 검색어의 모든 낱말이 질문이나 답변에 들어 있는 FAQ만 남깁니다. 띄어쓰기와 대소문자는 무시합니다. */
export function searchFaqs(faqs: readonly Faq[], query: string): Faq[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...faqs];
  return faqs.filter((faq) => {
    const text = `${faq.question} ${faq.answer}`.toLowerCase().replace(/\s+/g, "");
    return words.every((word) => text.includes(word));
  });
}

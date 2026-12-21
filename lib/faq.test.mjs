import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHAT_NOT_FOUND,
  groundChatAnswer,
  groupFaqs,
  parseFaq,
  searchFaqs,
  suggestFaqs,
  toFaqRow,
  validateChatMessage,
  validateFaq,
} from "./faq.ts";

const faq = (id, category, question, answer, sortOrder = 0) => ({
  id,
  category,
  question,
  answer,
  sortOrder,
  isPublished: true,
});

const faqs = [
  faq("a", "면접 연습", "음성 답변이 글자로 안 바뀌어요.", "마이크 권한을 허용했는지 확인해 주세요.", 20),
  faq("b", "이용 방법", "로그인하지 않아도 쓸 수 있나요?", "네. 로그인 없이 모두 쓸 수 있어요.", 10),
  faq("c", "면접 연습", "어떤 면접을 연습할 수 있나요?", "개발, PM, 디자인 직무를 연습할 수 있어요.", 10),
];

test("validates FAQ fields with the database limits", () => {
  const ok = { category: "이용 방법", question: "질문", answer: "답변", sortOrder: 10, isPublished: true };
  assert.deepEqual(validateFaq(ok), {});

  const errors = validateFaq({ category: "기타", question: " ", answer: "가".repeat(2001), sortOrder: 1.5, isPublished: true });
  assert.ok(errors.category);
  assert.equal(errors.question, "질문을 입력해 주세요.");
  assert.match(errors.answer, /2,000자/);
  assert.ok(errors.sortOrder);
  assert.match(validateFaq({ ...ok, question: "가".repeat(201) }).question, /200자/);
});

test("builds a trimmed FAQ row", () => {
  assert.deepEqual(
    toFaqRow({ category: "커뮤니티", question: " 질문 ", answer: " 답변 ", sortOrder: 5, isPublished: false }),
    { category: "커뮤니티", question: "질문", answer: "답변", sort_order: 5, is_published: false },
  );
});

test("parses only well-formed FAQ rows", () => {
  const row = { id: "x", category: "AI 피드백", question: "q", answer: "a", sort_order: 1, is_published: false };
  assert.equal(parseFaq(row).isPublished, false);
  assert.equal(parseFaq({ ...row, category: "모름" }), null);
  assert.equal(parseFaq(null), null);
});

test("groups FAQs in category order and sorts inside each category", () => {
  const groups = groupFaqs(faqs);
  assert.deepEqual(
    groups.map((g) => [g.category, g.faqs.map((f) => f.id)]),
    [
      ["이용 방법", ["b"]],
      ["면접 연습", ["c", "a"]],
    ],
  );
});

test("searches questions and answers, ignoring spaces", () => {
  assert.deepEqual(searchFaqs(faqs, "마이크").map((f) => f.id), ["a"]);
  assert.deepEqual(searchFaqs(faqs, "로그인 없이").map((f) => f.id), ["b"]);
  assert.deepEqual(searchFaqs(faqs, "  ").map((f) => f.id), ["a", "b", "c"]);
  assert.deepEqual(searchFaqs(faqs, "환불"), []);
});

test("checks the chat message length", () => {
  assert.equal(validateChatMessage("마이크가 안 돼요"), null);
  assert.ok(validateChatMessage("   "));
  assert.ok(validateChatMessage(42));
  assert.match(validateChatMessage("가".repeat(301)), /300자/);
});

test("keeps a chatbot answer only when it cites real FAQs", () => {
  const grounded = groundChatAnswer({ found: true, answer: " 권한을 확인해 보세요. ", faqIds: ["a", "a", "zzz"] }, faqs);
  assert.deepEqual(grounded, {
    found: true,
    answer: "권한을 확인해 보세요.",
    sources: [{ id: "a", question: "음성 답변이 글자로 안 바뀌어요." }],
  });
});

test("turns unsupported or malformed chatbot answers into not-found", () => {
  const notFound = { found: false, answer: CHAT_NOT_FOUND, sources: [] };
  assert.deepEqual(groundChatAnswer({ found: true, answer: "지어낸 답", faqIds: ["zzz"] }, faqs), notFound);
  assert.deepEqual(groundChatAnswer({ found: false, answer: "", faqIds: [] }, faqs), notFound);
  assert.deepEqual(groundChatAnswer({ found: true, answer: "답", faqIds: "a" }, faqs), notFound);
  assert.deepEqual(groundChatAnswer("text", faqs), notFound);
});

test("suggests FAQs by shared words when AI is unavailable", () => {
  assert.deepEqual(suggestFaqs(faqs, "마이크 권한은 어디서 바꿔요?").map((f) => f.id), ["a"]);
  assert.deepEqual(suggestFaqs(faqs, "로그인이 꼭 필요한가요").map((f) => f.id), ["b"]);
  assert.deepEqual(suggestFaqs(faqs, "환불 규정"), []);
  assert.deepEqual(suggestFaqs(faqs, "?!"), []);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canManagePost,
  canPinPost,
  canWritePost,
  cleanQuestions,
  displayAuthor,
  formatInterviewMonth,
  hasPostErrors,
  POST_BODY_MAX,
  POST_TITLE_MAX,
  practiceSetupFor,
  toPostRow,
  validatePost,
} from "./posts.ts";

const member = { userId: "member-1", isAdmin: false };
const admin = { userId: "admin-1", isAdmin: true };
const now = new Date(2026, 11, 21); // 2026년 12월 21일

const review = {
  board: "review",
  title: "실시간 코딩 + 프로젝트 질문 위주",
  body: "분위기는 편했어요.",
  companyName: " 카카오 ",
  interviewRole: "개발",
  interviewMonth: "2026-11",
};

test("accepts a company review with only the required fields", () => {
  assert.equal(hasPostErrors(validatePost(review, now)), false);
});

test("accepts a full company review", () => {
  const errors = validatePost(
    {
      ...review,
      interviewStage: "기술 면접",
      interviewResult: "합격",
      difficulty: 3,
      questions: ["자기소개 해 주세요", "", "  최근 프로젝트에서 맡은 역할은?  "],
    },
    now,
  );
  assert.equal(hasPostErrors(errors), false);
});

test("requires company, role and month for reviews", () => {
  const errors = validatePost({ board: "review", title: "후기", body: "내용" }, now);

  assert.equal(errors.companyName, "회사 이름을 입력해 주세요.");
  assert.equal(errors.interviewRole, "지원한 직무를 골라 주세요.");
  assert.equal(errors.interviewMonth, "면접 본 달을 골라 주세요.");
});

test("rejects future, malformed and too-old interview months", () => {
  assert.match(validatePost({ ...review, interviewMonth: "2027-01" }, now).interviewMonth, /아직 오지 않은/);
  assert.equal(hasPostErrors(validatePost({ ...review, interviewMonth: "2026-12" }, now)), false);
  assert.ok(validatePost({ ...review, interviewMonth: "2026-13" }, now).interviewMonth);
  assert.match(validatePost({ ...review, interviewMonth: "1999-12" }, now).interviewMonth, /2000년/);
});

test("limits company name, difficulty and options to the database rules", () => {
  assert.match(validatePost({ ...review, companyName: "가".repeat(51) }, now).companyName, /50자/);
  assert.ok(validatePost({ ...review, difficulty: 6 }, now).difficulty);
  assert.ok(validatePost({ ...review, difficulty: 2.5 }, now).difficulty);
  assert.ok(validatePost({ ...review, interviewRole: "마케팅" }, now).interviewRole);
  assert.ok(validatePost({ ...review, interviewStage: "3차 면접" }, now).interviewStage);
  assert.ok(validatePost({ ...review, interviewResult: "보류" }, now).interviewResult);
});

test("allows up to five questions of up to 200 characters", () => {
  assert.match(validatePost({ ...review, questions: ["1", "2", "3", "4", "5", "6"] }, now).questions, /5개/);
  assert.match(validatePost({ ...review, questions: ["짧은 질문", "가".repeat(201)] }, now).questions, /2번째/);
  assert.deepEqual(cleanQuestions([" a ", "", "  ", "b"]), ["a", "b"]);
});

test("requires a title and body after trimming spaces", () => {
  const errors = validatePost({ board: "notice", title: "   ", body: "\n\t" }, now);

  assert.equal(errors.title, "제목을 입력해 주세요.");
  assert.equal(errors.body, "내용을 입력해 주세요.");
});

test("enforces the same title and body limits as the database", () => {
  const ok = validatePost({ board: "notice", title: "가".repeat(POST_TITLE_MAX), body: "나".repeat(POST_BODY_MAX) }, now);
  const tooLong = validatePost(
    { board: "notice", title: "가".repeat(POST_TITLE_MAX + 1), body: "나".repeat(POST_BODY_MAX + 1) },
    now,
  );

  assert.equal(hasPostErrors(ok), false);
  assert.match(tooLong.title, /100자/);
  assert.match(tooLong.body, /5,000자/);
});

test("notices ignore review fields and only notices can be pinned", () => {
  assert.equal(hasPostErrors(validatePost({ board: "notice", title: "공지", body: "내용" }, now)), false);
  assert.ok(validatePost({ ...review, isPinned: true }, now).isPinned);
  assert.ok(validatePost({ board: "free", title: "제목", body: "내용" }, now).board);
});

test("builds a review row with a first-of-month date and cleaned questions", () => {
  assert.deepEqual(
    toPostRow({ ...review, title: " 후기 ", difficulty: 4, questions: [" 질문 ", ""], isPinned: true }),
    {
      board: "review",
      title: "후기",
      body: "분위기는 편했어요.",
      is_pinned: false,
      company_name: "카카오",
      interview_role: "개발",
      interview_month: "2026-11-01",
      interview_stage: null,
      interview_result: null,
      difficulty: 4,
      questions: ["질문"],
    },
  );
});

test("builds a notice row without review fields", () => {
  assert.deepEqual(
    toPostRow({ board: "notice", title: "공지", body: "내용", companyName: "카카오", questions: ["q"], isPinned: true }),
    {
      board: "notice",
      title: "공지",
      body: "내용",
      is_pinned: true,
      company_name: null,
      interview_role: null,
      interview_month: null,
      interview_stage: null,
      interview_result: null,
      difficulty: null,
      questions: [],
    },
  );
});

test("formats the interview month for display", () => {
  assert.equal(formatInterviewMonth("2026-11-01"), "2026년 11월");
  assert.equal(formatInterviewMonth(null), null);
});

test("maps a review to a practice role and interview type", () => {
  assert.deepEqual(practiceSetupFor({ interviewRole: "PM", interviewStage: "임원 면접" }), { role: "PM", type: "인성" });
  assert.deepEqual(practiceSetupFor({ interviewRole: "기타", interviewStage: "기술 면접" }), { role: "개발", type: "직무" });
  assert.deepEqual(practiceSetupFor({ interviewRole: "디자인", interviewStage: null }), { role: "디자인", type: "직무" });
});

test("shows 관리자 instead of the nickname on notices", () => {
  assert.equal(displayAuthor({ board: "notice", authorNickname: "순무" }), "관리자");
  assert.equal(displayAuthor({ board: "review", authorNickname: "순무" }), "순무");
});

test("only admins can write notices; members can write reviews; guests cannot write", () => {
  assert.equal(canWritePost("notice", admin), true);
  assert.equal(canWritePost("notice", member), false);
  assert.equal(canWritePost("review", member), true);
  assert.equal(canWritePost("review", null), false);
});

test("authors and admins can manage a post; other members cannot", () => {
  const post = { authorId: "member-1" };

  assert.equal(canManagePost(post, member), true);
  assert.equal(canManagePost(post, admin), true);
  assert.equal(canManagePost(post, { userId: "member-2", isAdmin: false }), false);
  assert.equal(canManagePost(post, null), false);
});

test("only admins can pin, and only notices", () => {
  assert.equal(canPinPost("notice", admin), true);
  assert.equal(canPinPost("review", admin), false);
  assert.equal(canPinPost("notice", member), false);
});

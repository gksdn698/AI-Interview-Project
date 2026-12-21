import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canManagePost,
  displayAuthor,
  canPinPost,
  canWritePost,
  hasPostErrors,
  POST_BODY_MAX,
  POST_TITLE_MAX,
  toPostRow,
  validatePost,
} from "./posts.ts";

const member = { userId: "member-1", isAdmin: false };
const admin = { userId: "admin-1", isAdmin: true };

test("accepts a valid review with optional interview info", () => {
  const errors = validatePost({
    board: "review",
    title: " 개발 직무 면접 후기 ",
    body: "압박 질문이 많았어요.",
    interviewRole: "개발",
    interviewType: "직무",
  });

  assert.equal(hasPostErrors(errors), false);
});

test("requires a title and body after trimming spaces", () => {
  const errors = validatePost({ board: "review", title: "   ", body: "\n\t" });

  assert.equal(errors.title, "제목을 입력해 주세요.");
  assert.equal(errors.body, "내용을 입력해 주세요.");
});

test("enforces the same length limits as the database", () => {
  const ok = validatePost({ board: "notice", title: "가".repeat(POST_TITLE_MAX), body: "나".repeat(POST_BODY_MAX) });
  const tooLong = validatePost({
    board: "notice",
    title: "가".repeat(POST_TITLE_MAX + 1),
    body: "나".repeat(POST_BODY_MAX + 1),
  });

  assert.equal(hasPostErrors(ok), false);
  assert.match(tooLong.title, /100자/);
  assert.match(tooLong.body, /5,000자/);
});

test("rejects unknown boards and interview options", () => {
  const errors = validatePost({
    board: "free",
    title: "제목",
    body: "내용",
    interviewRole: "마케팅",
    interviewType: "임원",
  });

  assert.ok(errors.board);
});

test("keeps interview info and pinning to the right board", () => {
  const notice = validatePost({ board: "notice", title: "공지", body: "내용", interviewRole: "개발" });
  const pinnedReview = validatePost({ board: "review", title: "후기", body: "내용", isPinned: true });
  const badReview = validatePost({ board: "review", title: "후기", body: "내용", interviewRole: "마케팅" });

  assert.ok(notice.interviewRole);
  assert.ok(pinnedReview.isPinned);
  assert.ok(badReview.interviewRole);
});

test("builds a trimmed database row without values the board cannot hold", () => {
  assert.deepEqual(
    toPostRow({ board: "review", title: " 후기 ", body: " 내용 ", interviewRole: "PM", isPinned: true }),
    { board: "review", title: "후기", body: "내용", interview_role: "PM", interview_type: null, is_pinned: false },
  );
  assert.deepEqual(
    toPostRow({ board: "notice", title: "공지", body: "내용", interviewType: "인성", isPinned: true }),
    { board: "notice", title: "공지", body: "내용", interview_role: null, interview_type: null, is_pinned: true },
  );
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

test("shows 관리자 instead of the nickname on notices", () => {
  assert.equal(displayAuthor({ board: "notice", authorNickname: "순무" }), "관리자");
  assert.equal(displayAuthor({ board: "review", authorNickname: "순무" }), "순무");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AI_FEEDBACK_UNAVAILABLE,
  NETWORK_ERROR_MESSAGE,
  REQUEST_TIMEOUT_MESSAGE,
  aiFailureMessage,
  toUserMessage,
} from "./user-error.ts";

test("keeps Korean messages we wrote ourselves", () => {
  assert.equal(toUserMessage(new Error("이 글을 지울 권한이 없어요."), "실패"), "이 글을 지울 권한이 없어요.");
});

test("hides English library messages behind the fallback", () => {
  assert.equal(toUserMessage(new Error("duplicate key value violates unique constraint"), "저장하지 못했어요."), "저장하지 못했어요.");
  // Supabase 오류처럼 Error가 아닌 객체도 처리합니다.
  assert.equal(toUserMessage({ message: "JWT expired", code: "PGRST301" }, "다시 시도해 주세요."), "다시 시도해 주세요.");
  assert.equal(toUserMessage(undefined, "기본 문구"), "기본 문구");
});

test("turns failed requests into a connection message", () => {
  assert.equal(toUserMessage(new TypeError("Failed to fetch"), "x"), NETWORK_ERROR_MESSAGE);
  assert.equal(toUserMessage(new TypeError("NetworkError when attempting to fetch resource."), "x"), NETWORK_ERROR_MESSAGE);
  assert.equal(toUserMessage({ message: "TypeError: Load failed" }, "x"), NETWORK_ERROR_MESSAGE);
});

test("turns timeouts into a timeout message", () => {
  const timeout = new Error("signal timed out");
  timeout.name = "TimeoutError";
  assert.equal(toUserMessage(timeout, "x"), REQUEST_TIMEOUT_MESSAGE);
});

test("gives a reason-specific message for each AI failure", () => {
  assert.match(aiFailureMessage("rate_limited"), /사용량/);
  for (const code of ["timeout", "service_unavailable", "unavailable", "busy"]) {
    assert.match(aiFailureMessage(code), /혼잡/);
  }
  assert.match(aiFailureMessage("invalid_output"), /응답을 읽지/);
  // 키 문제는 사용자에게 내부 원인을 드러내지 않습니다.
  assert.equal(aiFailureMessage("invalid_key"), AI_FEEDBACK_UNAVAILABLE);
  assert.equal(aiFailureMessage("missing_key"), AI_FEEDBACK_UNAVAILABLE);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { postShare, SHARE_TEXT_MAX, SITE_SHARE, toKakaoMessage } from "./kakao-share.ts";

const origin = "https://take2.example";

test("서비스 공유는 첫 화면으로 연결한다", () => {
  const message = toKakaoMessage(SITE_SHARE, origin);
  assert.equal(message.objectType, "text");
  assert.equal(message.text, SITE_SHARE.text);
  assert.deepEqual(message.link, { mobileWebUrl: `${origin}/`, webUrl: `${origin}/` });
});

test("글 공유에는 제목과 그 글의 링크만 들어간다", () => {
  const message = toKakaoMessage(postShare({ id: "a&b", title: " 네이버 1차 면접 후기 ", body: "본문" }), origin);
  assert.equal(message.text, "[take2 커뮤니티] 네이버 1차 면접 후기");
  assert.equal(message.link.webUrl, `${origin}/community/post?id=a%26b`);
  assert.ok(!JSON.stringify(message).includes("본문"));
});

test("긴 문구는 최대 글자 수에 맞춰 줄인다", () => {
  const { text } = toKakaoMessage(postShare({ id: "1", title: "가".repeat(300) }), origin);
  assert.equal(Array.from(text).length, SHARE_TEXT_MAX);
  assert.ok(text.endsWith("…"));
});

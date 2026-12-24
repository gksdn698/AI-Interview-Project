import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LOG_EVENTS, apiFailLevel, buildLogPayload, errorCodeOf, sanitizePage, sendLog } from "./logger.ts";

const NOW = Date.UTC(2026, 11, 24, 3, 0, 0);

test("builds a payload with only the allowed fields", () => {
  const payload = buildLogPayload(
    { event: "ai_feedback", level: "warn", durationMs: 1234.6, statusCode: 429, errorCode: "http_429" },
    "/interview",
    NOW,
  );
  assert.deepEqual(payload, {
    event_name: "ai_feedback",
    level: "warn",
    page: "/interview",
    duration_ms: 1235,
    status_code: 429,
    error_code: "http_429",
    occurred_at: "2026-12-24T03:00:00.000Z",
  });
});

test("uses the first allowed level when none is given", () => {
  assert.equal(buildLogPayload({ event: "page_view" }, "/", NOW)?.level, "info");
});

test("rejects events and levels outside the allowlist", () => {
  assert.equal(buildLogPayload({ event: "drop_table" }, "/", NOW), null);
  assert.equal(buildLogPayload({ event: "page_view", level: "error" }, "/", NOW), null);
});

test("never keeps query strings, hashes or odd characters in the page", () => {
  assert.equal(sanitizePage("/auth/callback?code=secret-token#x"), "/auth/callback");
  assert.equal(sanitizePage("/community/post?id=abc"), "/community/post");
  assert.equal(sanitizePage("/a b<script>"), "/a_b_script_");
  assert.equal(sanitizePage(""), "/");
  assert.ok(sanitizePage(`/${"x".repeat(500)}`).length <= 120);
});

test("drops error codes that look like free text", () => {
  const payload = buildLogPayload(
    { event: "client_error", level: "error", errorCode: "Cannot read properties of undefined" },
    "/",
    NOW,
  );
  assert.equal(payload?.error_code, null);
});

test("clamps duration and drops invalid status codes", () => {
  const payload = buildLogPayload({ event: "ai_feedback", level: "info", durationMs: 9e9, statusCode: 1000 }, "/", NOW);
  assert.equal(payload?.duration_ms, 600_000);
  assert.equal(payload?.status_code, null);
  assert.equal(buildLogPayload({ event: "ai_feedback", level: "info", durationMs: -5 }, "/", NOW)?.duration_ms, 0);
});

test("errorCodeOf returns a short code, never the message", () => {
  assert.equal(errorCodeOf({ code: "42501", message: "permission denied for table posts" }), "42501");
  assert.equal(errorCodeOf(new TypeError("user typed 비밀번호123")), "TypeError");
  assert.equal(errorCodeOf(new TypeError("Failed to fetch")), "network");
  assert.equal(errorCodeOf("some string"), "unknown");
  assert.equal(errorCodeOf(null), "unknown");
});

test("apiFailLevel treats expected failures as warn", () => {
  assert.equal(apiFailLevel(429), "warn");
  assert.equal(apiFailLevel(503), "warn");
  assert.equal(apiFailLevel(undefined, "TimeoutError"), "warn");
  assert.equal(apiFailLevel(500), "error");
  assert.equal(apiFailLevel(502), "error");
});

test("sendLog never throws, even outside a browser", () => {
  assert.doesNotThrow(() => sendLog({ event: "page_view" }));
  assert.doesNotThrow(() => sendLog({ event: "not_an_event" }));
});

test("Edge Function allowlist matches the client allowlist", () => {
  const source = readFileSync(new URL("../supabase/functions/log-event/index.ts", import.meta.url), "utf8");
  const block = source.slice(source.indexOf("const LOG_EVENTS"), source.indexOf("};", source.indexOf("const LOG_EVENTS")));
  const edgeEvents = Object.fromEntries(
    [...block.matchAll(/^\s+([a-z_]+): \[([^\]]*)\]/gm)].map(([, name, levels]) => [
      name,
      [...levels.matchAll(/"(\w+)"/g)].map(([, level]) => level),
    ]),
  );
  assert.deepEqual(edgeEvents, LOG_EVENTS);
});

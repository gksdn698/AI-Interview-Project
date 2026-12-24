import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays,
  fillDays,
  formatPercent,
  formatSeconds,
  kstToday,
  kstTodayStartIso,
  niceTicks,
  parseDailyStats,
  parseRecentLogs,
  rangeDays,
  shortDay,
  summarize,
} from "./admin-stats.ts";

// 2026-12-24 16:00 UTC = 2026-12-25 01:00 KST
const AFTER_KST_MIDNIGHT = Date.UTC(2026, 11, 24, 16, 0, 0);
// 2026-12-24 14:00 UTC = 2026-12-24 23:00 KST
const BEFORE_KST_MIDNIGHT = Date.UTC(2026, 11, 24, 14, 0, 0);

test("uses Korean time for today", () => {
  assert.equal(kstToday(AFTER_KST_MIDNIGHT), "2026-12-25");
  assert.equal(kstToday(BEFORE_KST_MIDNIGHT), "2026-12-24");
  assert.equal(kstTodayStartIso(AFTER_KST_MIDNIGHT), "2026-12-24T15:00:00.000Z");
});

test("range ends yesterday and is oldest first", () => {
  assert.deepEqual(rangeDays(AFTER_KST_MIDNIGHT, 3), ["2026-12-22", "2026-12-23", "2026-12-24"]);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("parses rows and drops malformed ones", () => {
  const parsed = parseDailyStats([
    { day: "2026-12-23", visits: 10, interview_starts: 3, interview_completes: 2, ai_feedback_ok: 2, ai_feedback_fail: 1, errors: 1, avg_ai_feedback_ms: 4200.4 },
    { day: "not-a-day", visits: 1 },
    null,
  ]);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].visits, 10);
  assert.equal(parsed[0].warns, 0);
  assert.equal(parsed[0].avgAiFeedbackMs, 4200);
  assert.deepEqual(parseDailyStats("nope"), []);
});

test("fills missing days with zeros", () => {
  const filled = fillDays(parseDailyStats([{ day: "2026-12-23", visits: 5 }]), ["2026-12-22", "2026-12-23"]);
  assert.deepEqual(filled.map((d) => [d.day, d.visits]), [["2026-12-22", 0], ["2026-12-23", 5]]);
});

test("summarizes rates and weighted AI time", () => {
  const summary = summarize(
    parseDailyStats([
      { day: "2026-12-22", visits: 10, interview_starts: 4, interview_completes: 2, ai_feedback_ok: 1, ai_feedback_fail: 1, avg_ai_feedback_ms: 2000, errors: 1 },
      { day: "2026-12-23", visits: 5, interview_starts: 0, interview_completes: 1, ai_feedback_ok: 3, avg_ai_feedback_ms: 6000, warns: 2 },
    ]),
  );
  assert.equal(summary.visits, 15);
  assert.equal(summary.completionRate, 3 / 4);
  assert.equal(summary.aiFeedbackSuccessRate, 4 / 5);
  assert.equal(summary.avgAiFeedbackMs, 5000); // (2000*1 + 6000*3) / 4
  assert.equal(summary.errors, 1);
  assert.equal(summary.warns, 2);
});

test("rates are null when there is nothing to divide", () => {
  const summary = summarize([]);
  assert.equal(summary.completionRate, null);
  assert.equal(summary.aiFeedbackSuccessRate, null);
  assert.equal(summary.avgAiFeedbackMs, null);
});

test("parses recent warn/error logs only", () => {
  const logs = parseRecentLogs([
    { id: 1, event_name: "ai_feedback", level: "error", page: "/interview", status_code: 500, error_code: "http_500", created_at: "2026-12-24T01:00:00Z" },
    { id: 2, event_name: "page_view", level: "info", page: "/", created_at: "2026-12-24T01:00:00Z" },
  ]);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].statusCode, 500);
});

test("formats values for display", () => {
  assert.equal(formatPercent(0.873), "87%");
  assert.equal(formatPercent(null), "–");
  assert.equal(formatSeconds(4250), "4.3초");
  assert.equal(shortDay("2026-01-05"), "1/5");
});

test("nice ticks cover the max", () => {
  assert.deepEqual(niceTicks(0), [0, 1]);
  assert.deepEqual(niceTicks(7), [0, 2, 4, 6, 8]);
  const ticks = niceTicks(137);
  assert.ok(ticks.at(-1) >= 137);
  assert.ok(ticks.length <= 6);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { requestGeminiJson } from "./gemini-json.ts";

const request = {
  instructions: "Return a small JSON object.",
  input: { check: true },
  schema: { type: "object", properties: { ok: { type: "boolean" } } },
  maxOutputTokens: 16,
};

function response(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setup(t, fetchImplementation) {
  const originalFetch = globalThis.fetch;
  const originalSetTimeout = globalThis.setTimeout;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const delays = [];
  const models = [];

  process.env.GEMINI_API_KEY = "test-key";
  globalThis.fetch = async (url) => {
    const model = String(url).match(/\/models\/([^:]+):generateContent/)?.[1];
    models.push(model);
    return fetchImplementation(models.length);
  };
  globalThis.setTimeout = (callback, delay, ...args) => {
    delays.push(delay);
    return originalSetTimeout(callback, 0, ...args);
  };

  t.after(() => {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = originalSetTimeout;
    if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalApiKey;
  });

  return { delays, models };
}

test("retries primary 503s and timeouts, then succeeds on the first fallback model", async (t) => {
  const { delays, models } = setup(t, (call) => {
    if (call === 2 || call === 4) {
      throw Object.assign(new Error("request timed out"), { name: "TimeoutError" });
    }
    if (call <= 4) return response(503, { error: { code: 503, status: "UNAVAILABLE" } });
    return response(200, {
      candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
    });
  });

  const result = await requestGeminiJson(request);

  assert.deepEqual(result, { ok: true, value: { ok: true } });
  assert.deepEqual(delays, [1_000, 2_000, 4_000]);
  assert.deepEqual(models, [
    "gemini-3.8-flash",
    "gemini-3.8-flash",
    "gemini-3.8-flash",
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
  ]);
});

test("tries the next fallback model after the first fallback fails", async (t) => {
  const { delays, models } = setup(t, (call) => {
    if (call === 1) return response(429, { error: { code: 429, status: "RESOURCE_EXHAUSTED" } });
    if (call === 2) return response(503, { error: { code: 503, status: "UNAVAILABLE" } });
    return response(200, {
      candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
    });
  });

  const result = await requestGeminiJson(request);

  assert.deepEqual(result, { ok: true, value: { ok: true } });
  assert.deepEqual(delays, []);
  assert.deepEqual(models, [
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
  ]);
});

test("returns busy after primary retries and all fallback models fail", async (t) => {
  const { delays, models } = setup(t, (call) => {
    if (call <= 4) return response(503, { error: { code: 503, status: "UNAVAILABLE" } });
    throw Object.assign(new Error("request timed out"), { name: "TimeoutError" });
  });

  const result = await requestGeminiJson(request);

  assert.deepEqual(result, { ok: false, code: "busy" });
  assert.deepEqual(delays, [1_000, 2_000, 4_000]);
  assert.equal(models.length, 6);
  assert.deepEqual(models.slice(4), ["gemini-3.5-flash-lite", "gemini-3.6-flash"]);
});

test("tries the fallback model immediately when the primary is rate limited", async (t) => {
  const { delays, models } = setup(t, (call) => {
    if (call === 1) return response(429, { error: { code: 429, status: "RESOURCE_EXHAUSTED" } });
    return response(200, {
      candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
    });
  });

  const result = await requestGeminiJson(request);

  assert.deepEqual(result, { ok: true, value: { ok: true } });
  assert.deepEqual(delays, []);
  assert.deepEqual(models, ["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
});

test("does not retry authentication failures", async (t) => {
  const { delays, models } = setup(t, () => response(403, { error: { status: "PERMISSION_DENIED" } }));

  const result = await requestGeminiJson(request);

  assert.deepEqual(result, { ok: false, code: "invalid_key" });
  assert.deepEqual(delays, []);
  assert.deepEqual(models, ["gemini-3.8-flash"]);
});

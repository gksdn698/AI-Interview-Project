import assert from "node:assert/strict";
import { test } from "node:test";
import { requestGeminiJson, requestGeminiJsonFast, requestGeminiJsonQuick } from "./gemini-json.ts";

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

function captureTimeouts(t) {
  const originalTimeout = AbortSignal.timeout;
  const timeouts = [];
  AbortSignal.timeout = (ms) => {
    timeouts.push(ms);
    return originalTimeout.call(AbortSignal, ms);
  };
  t.after(() => {
    AbortSignal.timeout = originalTimeout;
  });
  return timeouts;
}

test("quick request uses the primary model with an 8 second limit", async (t) => {
  const timeouts = captureTimeouts(t);
  const { models } = setup(t, () =>
    response(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }),
  );

  const result = await requestGeminiJsonQuick(request);

  assert.deepEqual(result, { ok: true, value: { ok: true } });
  assert.deepEqual(models, ["gemini-3.8-flash"]);
  assert.deepEqual(timeouts, [8000]);
});

for (const [label, failure] of [
  ["rate limited", () => response(429, { error: { code: 429, status: "RESOURCE_EXHAUSTED" } })],
  ["unavailable", () => response(503, { error: { code: 503, status: "UNAVAILABLE" } })],
  ["timed out", () => { throw Object.assign(new Error("timed out"), { name: "TimeoutError" }); }],
]) {
  test(`quick request falls back to flash-lite once with a 7 second limit when ${label}`, async (t) => {
    const timeouts = captureTimeouts(t);
    const { delays, models } = setup(t, (call) =>
      call === 1
        ? failure()
        : response(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }),
    );

    const result = await requestGeminiJsonQuick(request);

    assert.deepEqual(result, { ok: true, value: { ok: true } });
    assert.deepEqual(models, ["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
    assert.deepEqual(timeouts, [8000, 7000]);
    assert.deepEqual(delays, []);
  });
}

test("quick request stops after two failed attempts", async (t) => {
  const { models } = setup(t, () => response(503, { error: { code: 503, status: "UNAVAILABLE" } }));

  const result = await requestGeminiJsonQuick(request);

  assert.deepEqual(result, { ok: false, code: "busy" });
  assert.deepEqual(models, ["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
});

function captureThinking(t) {
  const levels = [];
  const wrapped = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    levels.push(JSON.parse(init.body).generationConfig.thinkingConfig.thinkingLevel);
    return wrapped(url, init);
  };
  t.after(() => {
    globalThis.fetch = wrapped;
  });
  return levels;
}

const ok = () => response(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] });

test("fast request uses flash-lite with minimal thinking and a 5 second limit", async (t) => {
  const timeouts = captureTimeouts(t);
  const { models } = setup(t, ok);
  const levels = captureThinking(t);

  const result = await requestGeminiJsonFast(request);

  assert.deepEqual(result, { ok: true, value: { ok: true } });
  assert.deepEqual(models, ["gemini-3.5-flash-lite"]);
  assert.deepEqual(levels, ["MINIMAL"]);
  assert.deepEqual(timeouts, [5000]);
});

test("fast request falls back to the main model with low thinking once", async (t) => {
  const timeouts = captureTimeouts(t);
  const { delays, models } = setup(t, (call) =>
    call === 1 ? response(503, { error: { code: 503, status: "UNAVAILABLE" } }) : ok(),
  );
  const levels = captureThinking(t);

  const result = await requestGeminiJsonFast(request);

  assert.deepEqual(result, { ok: true, value: { ok: true } });
  assert.deepEqual(models, ["gemini-3.5-flash-lite", "gemini-3.8-flash"]);
  assert.deepEqual(levels, ["MINIMAL", "LOW"]);
  assert.deepEqual(timeouts, [5000, 8000]);
  assert.deepEqual(delays, []);
});

test("fast request reports rate limiting when both models are out of quota", async (t) => {
  const { models } = setup(t, () => response(429, { error: { code: 429, status: "RESOURCE_EXHAUSTED" } }));

  const result = await requestGeminiJsonFast(request);

  assert.deepEqual(result, { ok: false, code: "rate_limited" });
  assert.deepEqual(models, ["gemini-3.5-flash-lite", "gemini-3.8-flash"]);
});

test("fast request does not retry key problems", async (t) => {
  const { models } = setup(t, () => response(403, { error: { status: "PERMISSION_DENIED" } }));

  const result = await requestGeminiJsonFast(request);

  assert.deepEqual(result, { ok: false, code: "invalid_key" });
  assert.deepEqual(models, ["gemini-3.5-flash-lite"]);
});

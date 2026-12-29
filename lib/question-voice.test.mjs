import assert from "node:assert/strict";
import { test } from "node:test";
import { pickKoreanVoice, splitSentences } from "./question-voice.ts";

const voice = (name, lang = "ko-KR", localService = true) => ({ name, lang, localService });
const heami = voice("Microsoft Heami - Korean (Korean)");
const google = voice("Google 한국의", "ko-KR", false);
const sunhi = voice("Microsoft SunHi Online (Natural) - Korean (Korea)", "ko-KR", false);
const injoon = voice("Microsoft InJoon Online (Natural) - Korean (Korea)", "ko-KR", false);

test("prefers natural voices over the old Windows voice listed first", () => {
  assert.equal(pickKoreanVoice([heami, google]), google);
  assert.equal(pickKoreanVoice([heami, google, sunhi]), sunhi);
  assert.equal(pickKoreanVoice([voice("Eddy (한국어(대한민국))"), voice("Yuna")]).name, "Yuna");
});

test("gives interviewers different voices only within the best quality", () => {
  const picked = [0, 1, 2].map((speakerIndex) => pickKoreanVoice([heami, sunhi, injoon], { speakerIndex }));
  assert.deepEqual(picked, [sunhi, injoon, sunhi]);
  assert.equal(pickKoreanVoice([heami, google], { speakerIndex: 1 }), google);
});

test("localOnly never returns a remote voice", () => {
  assert.equal(pickKoreanVoice([google, sunhi, heami], { localOnly: true }), heami);
  assert.equal(pickKoreanVoice([google], { localOnly: true }), undefined);
});

test("ignores other languages and accepts Android language codes", () => {
  assert.equal(pickKoreanVoice([voice("Google US English", "en-US"), voice("x", "kok-IN")]), undefined);
  assert.equal(pickKoreanVoice([voice("Korean", "ko_KR")]).name, "Korean");
});

test("splits a question into sentences without losing text", () => {
  assert.deepEqual(splitSentences("경험을 말해 주세요. 근거는 무엇인가요?"), ["경험을 말해 주세요.", "근거는 무엇인가요?"]);
  assert.deepEqual(splitSentences("마침표 없는 질문"), ["마침표 없는 질문"]);
});

"use client";

// 마이크 점검 페이지 (/speech-test)
// 면접 전에 이 브라우저에서 한국어 받아쓰기, 답변 시간, 말 속도가 제대로 나오는지 확인합니다.
// 실제 면접 화면과 같은 lib/speech.ts를 씁니다. 개발용 정보(언어, 기기 내 처리, 이벤트 로그)는 맨 아래에 접어 둡니다.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import AuthButton from "@/app/auth-button";
import {
  checkLocalProcessing,
  createRecorder,
  getSpeechSupport,
  installLocalModel,
  type Recorder,
  type RecorderResult,
  type SpeechSupport,
} from "@/lib/speech";
import { countSyllables, speedLabel, syllablesPerMinute } from "@/lib/analysis";

// 브라우저 정보는 서버에서 알 수 없으므로 클라이언트에서만 읽습니다.
let supportCache: SpeechSupport | null = null;
const subscribe = () => () => {};
const getSupport = () => (supportCache ??= getSpeechSupport());
const getServerSupport = () => null;

type LogLine = { t: number; ev: string; detail?: string };
type CheckState = "ok" | "fail" | "pending";

function fmt(sec: number) {
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const SPEED_GUIDE: Record<"느림" | "적당" | "빠름", { tone: string; message: string }> = {
  느림: {
    tone: "bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
    message: "조금 느린 편이에요. 문장 사이 쉬는 시간을 줄여 보세요.",
  },
  적당: {
    tone: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
    message: "듣기 편한 속도예요. 면접에서도 이 정도로 말하면 좋아요.",
  },
  빠름: {
    tone: "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
    message: "조금 빠른 편이에요. 핵심 문장 뒤에 한 박자 쉬어 보세요.",
  },
};

function CheckItem({ state, label, detail }: { state: CheckState; label: string; detail: string }) {
  const icon =
    state === "ok"
      ? "bg-emerald-500 text-white"
      : state === "fail"
        ? "bg-red-500 text-white"
        : "bg-stone-200 text-stone-500 dark:bg-zinc-700 dark:text-zinc-300";
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden="true" className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${icon}`}>
        {state === "ok" ? "✓" : state === "fail" ? "!" : "·"}
      </span>
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="mt-0.5 text-xs leading-5 text-zinc-500">{detail}</p>
      </div>
    </li>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-2xl bg-stone-50 px-4 py-3 dark:bg-zinc-800">
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="mt-1 text-xl font-bold tabular-nums">
        {value}
        {unit && <span className="ml-1 text-xs font-medium text-zinc-500">{unit}</span>}
      </dd>
    </div>
  );
}

export default function SpeechTestPage() {
  const support = useSyncExternalStore(subscribe, getSupport, getServerSupport);

  const [lang, setLang] = useState("ko-KR");
  const [useLocal, setUseLocal] = useState(false);
  const [localStatus, setLocalStatus] = useState<string>("확인 전");

  const [listening, setListening] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<RecorderResult | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const [copied, setCopied] = useState(false);

  const recorder = useRef<Recorder | null>(null);
  const startAt = useRef(0);

  // 답변 중 경과 시간 표시
  useEffect(() => {
    if (!listening) return;
    const id = setInterval(() => setElapsed((performance.now() - startAt.current) / 1000), 200);
    return () => clearInterval(id);
  }, [listening]);

  // 페이지를 떠나면 마이크 끄기
  useEffect(() => () => recorder.current?.abort(), []);

  function addLog(ev: string, detail?: string) {
    const t = Math.round(performance.now() - startAt.current);
    setLog((prev) => [...prev.slice(-79), { t, ev, detail }]);
  }

  function start() {
    setFinalText("");
    setInterimText("");
    setErrorMsg(null);
    setResult(null);
    setLog([]);
    setElapsed(0);
    setCopied(false);
    startAt.current = performance.now();
    const r = createRecorder({
      lang,
      processLocally: useLocal,
      onText: (fin, interim) => {
        setFinalText(fin);
        setInterimText(interim);
      },
      onError: (_code, message) => {
        setErrorMsg(message);
        recorder.current?.abort();
        setListening(false);
        setElapsed(Math.max(0, (performance.now() - startAt.current) / 1000));
      },
      onDebug: addLog,
    });
    recorder.current = r;
    setListening(true);
    r.start();
  }

  async function stop() {
    if (!recorder.current) return;
    setListening(false);
    setFinishing(true);
    const res = await recorder.current.stop();
    setFinishing(false);
    setInterimText("");
    setFinalText(res.text);
    setElapsed(res.durationSec);
    setResult(res);
  }

  async function checkLocal() {
    setLocalStatus("확인 중…");
    try {
      setLocalStatus(await checkLocalProcessing(lang));
    } catch (e) {
      setLocalStatus("오류: " + String(e));
    }
  }

  async function installLocal() {
    setLocalStatus("내려받는 중…");
    try {
      const ok = await installLocalModel(lang);
      setLocalStatus(ok ? "설치 완료 (다시 확인해 보세요)" : "설치 실패");
    } catch (e) {
      setLocalStatus("오류: " + String(e));
    }
  }

  const spm = result ? syllablesPerMinute(result.text, result.durationSec) : null;
  const speed = speedLabel(spm);
  const syllables = result ? countSyllables(result.text) : 0;

  async function copyReport() {
    if (!result) return;
    const lines = [
      `[음성 테스트 결과]`,
      `브라우저: ${navigator.userAgent}`,
      `API: ${support?.api ?? "없음"} · 언어: ${lang} · 기기 내 처리: ${useLocal ? "켬" : "끔"} (${localStatus})`,
      `답변 시간: ${result.durationSec.toFixed(1)}초 · 음절: ${syllables} · 말 속도: ${spm ?? "-"} 음절/분 (${speed ?? "-"})`,
      `재시작 횟수: ${result.restarts} · 오류: ${result.error ?? "없음"}`,
      `받아 적은 글: ${result.text || "(없음)"}`,
      ``,
      `[이벤트 로그]`,
      ...log.map((l) => `${(l.t / 1000).toFixed(2)}s ${l.ev}${l.detail ? " " + l.detail : ""}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  // 마이크 권한은 실제로 들어 보기 전에는 알 수 없어서, 시도 결과로 표시합니다.
  const micState: CheckState = errorMsg ? "fail" : result || listening ? "ok" : "pending";
  const recognitionWorked = result ? result.text.trim().length > 0 : null;
  const statusText = listening ? "듣고 있어요" : finishing ? "마무리하는 중…" : result ? "점검 완료" : "준비됐어요";

  return (
    <main className="min-h-screen w-full bg-[#f3f0e9] px-5 py-7 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="text-2xl font-black tracking-tight text-orange-600">
            take2
          </Link>
          <AuthButton />
        </header>

        <div className="mt-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">Mic check</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">마이크 점검</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            면접 전에 목소리가 글로 잘 받아 적히는지 확인해요. 아래 버튼을 누르고 자기소개 한두 문장을 말해 보세요.
          </p>
        </div>

        {/* 녹음 */}
        <section className="mt-6 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <p
              aria-live="polite"
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                listening
                  ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"
                  : "bg-stone-100 text-stone-600 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${listening ? "animate-pulse bg-red-500" : result ? "bg-emerald-500" : "bg-stone-400"}`} />
              {statusText}
            </p>
            <p className="mt-3 text-5xl font-bold tabular-nums tracking-tight">{fmt(elapsed)}</p>

            <div className="relative mt-6">
              {listening && (
                <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-red-400/40" />
              )}
              <button
                type="button"
                onClick={listening ? stop : start}
                disabled={!listening && (!support?.supported || finishing)}
                aria-label={listening ? "말하기 끝내기" : "말하기 시작"}
                className={`relative grid h-24 w-24 place-items-center rounded-full text-white shadow-lg transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  listening ? "bg-red-600 hover:bg-red-700" : "bg-orange-500 hover:bg-orange-600"
                }`}
              >
                {listening ? (
                  <span aria-hidden="true" className="h-7 w-7 rounded-md bg-white" />
                ) : (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="3" width="6" height="11" rx="3" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                  </svg>
                )}
              </button>
            </div>
            <p className="mt-3 text-sm font-semibold">
              {listening ? "다 말했으면 눌러서 끝내기" : result ? "다시 해 보기" : "눌러서 말하기 시작"}
            </p>
          </div>

          <div className="mt-6 min-h-28 rounded-2xl bg-stone-50 p-4 text-[15px] leading-7 whitespace-pre-wrap dark:bg-zinc-800">
            {finalText}
            {interimText && <span className="text-zinc-400"> {interimText}</span>}
            {!finalText && !interimText && (
              <span className="text-zinc-400">
                {result ? "인식된 말이 없어요. 마이크 가까이에서 조금 더 크게 말해 보세요." : listening ? "듣고 있어요…" : "받아 적은 글이 여기에 나와요."}
              </span>
            )}
          </div>

          {errorMsg && (
            <p role="alert" className="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {errorMsg}
            </p>
          )}

          {result && (
            <div className="mt-6 border-t border-stone-200 pt-6 dark:border-zinc-800">
              <h2 className="text-sm font-bold">점검 결과</h2>
              <dl className="mt-3 grid grid-cols-3 gap-3">
                <Stat label="답변 시간" value={result.durationSec.toFixed(1)} unit="초" />
                <Stat label="받아 적은 양" value={String(syllables)} unit="음절" />
                <Stat label="말 속도" value={spm === null ? "-" : String(spm)} unit={spm === null ? undefined : "음절/분"} />
              </dl>
              {speed ? (
                <p className={`mt-3 rounded-2xl px-4 py-3 text-sm ${SPEED_GUIDE[speed].tone}`}>
                  <span className="font-semibold">{speed}</span> · {SPEED_GUIDE[speed].message}
                </p>
              ) : (
                <p className="mt-3 text-xs text-zinc-500">말 속도는 2초 넘게 말해야 계산돼요.</p>
              )}
            </div>
          )}
        </section>

        {/* 환경 점검 */}
        <section className="mt-4 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
          <h2 className="text-sm font-bold">이 기기 점검</h2>
          {support === null ? (
            <p className="mt-3 text-sm text-zinc-500">확인하는 중…</p>
          ) : (
            <ul className="mt-4 space-y-4">
              <CheckItem
                state={support.supported ? "ok" : "fail"}
                label="음성 인식 지원"
                detail={support.supported ? "이 브라우저에서 음성 답변을 쓸 수 있어요." : "이 브라우저는 음성 인식을 지원하지 않아요. 크롬이나 사파리를 쓰거나, 면접에서 타이핑으로 답변해 주세요."}
              />
              <CheckItem
                state={support.secureContext ? "ok" : "fail"}
                label="보안 연결"
                detail={support.secureContext ? "마이크를 쓸 수 있는 안전한 주소예요." : "마이크는 https 주소에서만 쓸 수 있어요."}
              />
              <CheckItem
                state={micState}
                label="마이크 권한"
                detail={micState === "ok" ? "마이크가 연결됐어요." : micState === "fail" ? "위 안내를 따라 마이크를 허용한 뒤 다시 시도해 주세요." : "말하기를 시작하면 브라우저가 마이크 사용을 물어봐요. 허용을 눌러 주세요."}
              />
              <CheckItem
                state={recognitionWorked === null ? "pending" : recognitionWorked ? "ok" : "fail"}
                label="받아쓰기"
                detail={recognitionWorked === null ? "한 번 말해 보면 확인할 수 있어요." : recognitionWorked ? "목소리가 글로 잘 받아 적혔어요." : "받아 적힌 글이 없어요. 주변 소음을 줄이고 다시 해 보세요."}
              />
            </ul>
          )}
        </section>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Link
            href="/"
            className="rounded-2xl bg-orange-500 px-6 py-3 text-center font-semibold text-white hover:bg-orange-600"
          >
            면접 시작하러 가기
          </Link>
        </div>

        {/* 개발·문제 해결용 정보 */}
        <details className="mt-8 rounded-2xl border border-stone-200 bg-white/60 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900/60">
          <summary className="cursor-pointer font-semibold text-zinc-500">문제 해결용 상세 정보</summary>
          <div className="mt-4 space-y-3 text-zinc-600 dark:text-zinc-400">
            <p>
              음성 인식 API:{" "}
              {support?.supported ? (support.api === "webkit" ? "webkitSpeechRecognition" : "SpeechRecognition") : "없음"}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2">
                언어
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  disabled={listening}
                  className="rounded-lg border border-stone-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
                >
                  <option value="ko-KR">한국어 (ko-KR)</option>
                  <option value="en-US">영어 (en-US)</option>
                </select>
              </label>
              {support?.localCheckable && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={useLocal} onChange={(e) => setUseLocal(e.target.checked)} disabled={listening} />
                  기기 내 처리 사용
                </label>
              )}
            </div>
            {support?.localCheckable && (
              <div className="flex flex-wrap items-center gap-2">
                <span>기기 내 처리: {localStatus}</span>
                <button type="button" onClick={checkLocal} className="rounded-lg border border-stone-300 px-2 py-1 text-xs dark:border-zinc-700">
                  확인
                </button>
                {localStatus === "downloadable" && (
                  <button type="button" onClick={installLocal} className="rounded-lg border border-stone-300 px-2 py-1 text-xs dark:border-zinc-700">
                    한국어 모델 받기
                  </button>
                )}
              </div>
            )}
            {result && (
              <div className="flex flex-wrap items-center gap-3">
                <span>엔진 자동 재시작 {result.restarts}회</span>
                <button type="button" onClick={copyReport} className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs dark:border-zinc-700">
                  {copied ? "복사했어요" : "결과와 로그 복사"}
                </button>
              </div>
            )}
            {log.length > 0 && (
              <ol className="max-h-60 overflow-auto rounded-xl bg-stone-100 p-3 font-mono text-xs dark:bg-zinc-800">
                {log.map((l, i) => (
                  <li key={i}>
                    {(l.t / 1000).toFixed(2)}s <b>{l.ev}</b> {l.detail}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </details>
      </div>
    </main>
  );
}

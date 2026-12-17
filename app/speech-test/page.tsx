"use client";

// 1~2일차 음성 테스트 페이지 (/speech-test)
// 휴대폰과 PC에서 한국어 받아쓰기, 답변 시간, 말 속도가 제대로 나오는지 확인합니다.
// 확인이 끝나면 이 페이지는 지워도 됩니다. 실제 면접 화면은 같은 lib/speech.ts를 씁니다.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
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

function fmt(sec: number) {
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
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
  const syllables = result ? countSyllables(result.text) : 0;

  async function copyReport() {
    if (!result) return;
    const lines = [
      `[음성 테스트 결과]`,
      `브라우저: ${navigator.userAgent}`,
      `API: ${support?.api ?? "없음"} · 언어: ${lang} · 기기 내 처리: ${useLocal ? "켬" : "끔"} (${localStatus})`,
      `답변 시간: ${result.durationSec.toFixed(1)}초 · 음절: ${syllables} · 말 속도: ${spm ?? "-"} 음절/분 (${speedLabel(spm) ?? "-"})`,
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

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8 text-[15px]">
      <h1 className="text-2xl font-bold">음성 인식 테스트</h1>
      <p className="mt-1 text-sm text-zinc-500">
        답변 시작을 누르고 말한 뒤 답변 끝을 누르세요. 받아 적은 글, 답변 시간, 말 속도를 확인합니다.
      </p>

      {/* 환경 */}
      <section className="mt-6 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="text-sm font-semibold">이 브라우저</h2>
        {support === null ? (
          <p className="mt-2 text-sm text-zinc-500">확인 중…</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            <li>음성 인식: {support.supported ? `지원 (${support.api === "webkit" ? "webkitSpeechRecognition" : "SpeechRecognition"})` : "지원 안 함 → 타이핑 답변만 가능"}</li>
            <li>HTTPS: {support.secureContext ? "예" : "아니요 → HTTPS나 localhost로 열어 주세요."}</li>
            <li className="flex flex-wrap items-center gap-2">
              기기 내 처리: {support.localCheckable ? localStatus : "확인 기능 없음 (서버 처리)"}
              {support.localCheckable && (
                <>
                  <button onClick={checkLocal} className="rounded-md border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700">
                    확인
                  </button>
                  {localStatus === "downloadable" && (
                    <button onClick={installLocal} className="rounded-md border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700">
                      한국어 모델 받기
                    </button>
                  )}
                </>
              )}
            </li>
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            언어
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              disabled={listening}
              className="rounded-md border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700"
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
      </section>

      {/* 녹음 */}
      <section className="mt-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-zinc-500">{listening ? "답변 중" : finishing ? "마무리 중…" : "대기"}</div>
            <div className="text-3xl font-bold tabular-nums">{fmt(elapsed)}</div>
          </div>
          {listening ? (
            <button onClick={stop} className="h-12 rounded-xl bg-red-600 px-6 font-semibold text-white">
              ■ 답변 끝
            </button>
          ) : (
            <button
              onClick={start}
              disabled={!support?.supported || finishing}
              className="h-12 rounded-xl bg-orange-500 px-6 font-semibold text-white disabled:opacity-40"
            >
              ● 답변 시작
            </button>
          )}
        </div>

        <div className="mt-4 min-h-24 rounded-lg bg-zinc-100 p-3 leading-relaxed whitespace-pre-wrap dark:bg-zinc-900">
          {finalText}
          {interimText && <span className="text-zinc-400"> {interimText}</span>}
          {!finalText && !interimText && (
            <span className="text-zinc-400">
              {result ? "인식된 말이 없어요." : listening ? "듣고 있어요…" : "받아 적은 글이 여기에 나와요."}
            </span>
          )}
        </div>

        {errorMsg && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{errorMsg}</p>}
      </section>

      {/* 결과 */}
      {result && (
        <section className="mt-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="text-sm font-semibold">결과</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-zinc-500">답변 시간</dt>
              <dd className="text-lg font-semibold tabular-nums">{result.durationSec.toFixed(1)}초</dd>
            </div>
            <div>
              <dt className="text-zinc-500">음절 수</dt>
              <dd className="text-lg font-semibold tabular-nums">{syllables}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">말 속도</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {spm ?? "-"} <span className="text-xs font-normal text-zinc-500">음절/분 {speedLabel(spm) ? `· ${speedLabel(spm)}` : ""}</span>
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">자동 재시작</dt>
              <dd className="text-lg font-semibold tabular-nums">{result.restarts}회</dd>
            </div>
          </dl>
          <button onClick={copyReport} className="mt-4 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
            {copied ? "복사했어요" : "결과와 로그 복사 (기록용)"}
          </button>
        </section>
      )}

      {/* 이벤트 로그 */}
      {log.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-zinc-500">엔진 이벤트 로그 ({log.length})</summary>
          <ol className="mt-2 max-h-72 overflow-auto rounded-lg bg-zinc-100 p-3 font-mono text-xs dark:bg-zinc-900">
            {log.map((l, i) => (
              <li key={i}>
                {(l.t / 1000).toFixed(2)}s <b>{l.ev}</b> {l.detail}
              </li>
            ))}
          </ol>
        </details>
      )}

      <div className="mt-8 flex justify-center border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <Link
          href="/"
          aria-label="음성 테스트를 종료하고 처음 화면으로 이동"
          className="min-w-40 rounded-xl border border-zinc-300 px-6 py-3 text-center font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          종료
        </Link>
      </div>
    </main>
  );
}

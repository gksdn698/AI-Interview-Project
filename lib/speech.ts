// 음성 인식(Web Speech API) 래퍼.
// - 크롬/엣지/안드로이드 크롬은 SpeechRecognition 또는 webkitSpeechRecognition,
//   아이폰 사파리는 webkitSpeechRecognition을 씁니다.
// - "답변 시작" ~ "답변 끝" 버튼 사이를 한 번의 답변으로 봅니다. 중간에 엔진이 스스로
//   끝나 버리면(모바일에서 자주 일어남) 자동으로 다시 켜서 이어 받아 적습니다.
// - 답변 시간은 버튼을 누른 시각 기준으로 잽니다. 엔진이 말소리를 감지한 시각과는 다를 수 있습니다.

import {
  splitTranscriptSegments,
  updateTranscriptSegments,
  type TranscriptSegment,
} from "./speech-transcript.ts";

/* ---------- 타입 (TypeScript 기본 DOM 타입에 SpeechRecognition이 없어서 직접 선언) ---------- */

export type LocalAvailability = "available" | "downloadable" | "downloading" | "unavailable";

interface RecognitionAlternative { transcript: string; confidence: number }
interface RecognitionResult { readonly isFinal: boolean; readonly length: number; [index: number]: RecognitionAlternative }
interface RecognitionResultList { readonly length: number; [index: number]: RecognitionResult }
interface RecognitionEvent extends Event { readonly resultIndex: number; readonly results: RecognitionResultList }
interface RecognitionErrorEvent extends Event { readonly error: string; readonly message: string }

interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean; // 크롬 최신 버전에만 있음
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
}

interface RecognitionCtor {
  new (): Recognition;
  available?: (opts: { langs: string[]; processLocally: boolean }) => Promise<LocalAvailability>;
  install?: (opts: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
}

/* ---------- 지원 여부 ---------- */

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type SpeechSupport = {
  supported: boolean;
  /** "standard" = SpeechRecognition, "webkit" = webkitSpeechRecognition */
  api: "standard" | "webkit" | null;
  /** 마이크는 HTTPS(또는 localhost)에서만 동작 */
  secureContext: boolean;
  /** 기기 내 처리 확인 함수가 있는지 (크롬 최신 버전) */
  localCheckable: boolean;
};

export function getSpeechSupport(): SpeechSupport {
  if (typeof window === "undefined") return { supported: false, api: null, secureContext: false, localCheckable: false };
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const ctor = getCtor();
  return {
    supported: !!ctor,
    api: w.SpeechRecognition ? "standard" : w.webkitSpeechRecognition ? "webkit" : null,
    secureContext: window.isSecureContext,
    localCheckable: typeof ctor?.available === "function",
  };
}

/** 기기 내 처리(processLocally)로 해당 언어를 받아 적을 수 있는지 확인 */
export async function checkLocalProcessing(lang = "ko-KR"): Promise<LocalAvailability | "unsupported"> {
  const ctor = getCtor();
  if (!ctor?.available) return "unsupported";
  return ctor.available({ langs: [lang], processLocally: true });
}

/** 기기 내 처리용 언어 모델 내려받기. 버튼 클릭 같은 사용자 동작 안에서 불러야 합니다. */
export async function installLocalModel(lang = "ko-KR"): Promise<boolean> {
  const ctor = getCtor();
  if (!ctor?.install) return false;
  return ctor.install({ langs: [lang], processLocally: true });
}

/* ---------- 오류 메시지 ---------- */

export const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed": "마이크 권한이 거부됐어요. 주소창의 자물쇠 아이콘에서 마이크를 허용해 주세요.",
  "service-not-allowed": "이 브라우저에서 음성 인식 서비스를 쓸 수 없어요.",
  "audio-capture": "마이크를 찾을 수 없어요. 다른 앱이 마이크를 쓰고 있는지 확인해 주세요.",
  network: "음성 인식 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.",
  "language-not-supported": "이 브라우저는 한국어 인식을 지원하지 않아요.",
  "no-speech": "말소리가 들리지 않았어요.",
  aborted: "음성 인식이 중단됐어요.",
};

/** 답변을 이어갈 수 없는 오류 (이 경우 자동 재시작하지 않음) */
const FATAL = new Set(["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported", "network"]);

/* ---------- 녹음기 ---------- */

export type RecorderOptions = {
  lang?: string;
  processLocally?: boolean;
  onText?: (finalText: string, interimText: string) => void;
  onError?: (code: string, message: string) => void;
  /** 테스트 페이지에서 엔진 이벤트를 보기 위한 로그 */
  onDebug?: (event: string, detail?: string) => void;
};

export type RecorderResult = {
  text: string;
  durationSec: number;
  /** 엔진이 스스로 끝나서 다시 켠 횟수 */
  restarts: number;
  error: string | null;
};

export type Recorder = {
  start: () => void;
  stop: () => Promise<RecorderResult>;
  abort: () => void;
};

export function createRecorder(opts: RecorderOptions = {}): Recorder {
  const Ctor = getCtor();
  const lang = opts.lang ?? "ko-KR";
  const log = (ev: string, detail?: string) => opts.onDebug?.(ev, detail);

  let rec: Recognition | null = null;
  let active = false; // 사용자가 "답변 끝"을 누르기 전까지 true
  let committed = ""; // 이전 세션(재시작 전)에서 확정된 글자
  let sessionFinal = ""; // 현재 세션에서 확정된 글자
  let sessionSegments: TranscriptSegment[] = [];
  let startedAt = 0;
  let stoppedAt = 0;
  let restarts = 0;
  let error: string | null = null;
  let endWaiter: (() => void) | null = null;

  const fullFinal = () => [committed, sessionFinal].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();

  function openSession() {
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = false;
    r.maxAlternatives = 1;
    if (opts.processLocally && "processLocally" in r) r.processLocally = true;

    r.onstart = () => log("start");
    r.onspeechstart = () => log("speechstart");
    r.onspeechend = () => log("speechend");
    r.onresult = (e) => {
      const results = Array.from({ length: e.results.length }, (_, index) => ({
        transcript: e.results[index][0]?.transcript ?? "",
        isFinal: e.results[index].isFinal,
      }));
      sessionSegments = updateTranscriptSegments(sessionSegments, results, e.resultIndex);
      const { finalText, interimText } = splitTranscriptSegments(sessionSegments);
      sessionFinal = finalText;
      log("result", `final=${JSON.stringify(finalText)} interim=${JSON.stringify(interimText)}`);
      opts.onText?.(fullFinal(), interimText);
    };
    r.onerror = (e) => {
      log("error", e.error);
      if (e.error === "no-speech" || e.error === "aborted") return; // 조용히 넘어가고 onend에서 재시작
      error = e.error;
      opts.onError?.(e.error, ERROR_MESSAGES[e.error] ?? `음성 인식 오류: ${e.error}`);
      if (FATAL.has(e.error)) active = false;
    };
    r.onend = () => {
      log("end");
      committed = fullFinal();
      sessionFinal = "";
      sessionSegments = [];
      if (active) {
        restarts++;
        log("restart", String(restarts));
        try {
          openSession();
        } catch (err) {
          log("restart-failed", String(err));
          active = false;
        }
      } else {
        endWaiter?.();
        endWaiter = null;
      }
    };
    rec = r;
    r.start();
  }

  return {
    start() {
      if (!Ctor) {
        opts.onError?.("unsupported", "이 브라우저는 음성 인식을 지원하지 않아요. 타이핑으로 답변해 주세요.");
        return;
      }
      committed = "";
      sessionFinal = "";
      sessionSegments = [];
      restarts = 0;
      error = null;
      active = true;
      startedAt = performance.now();
      openSession();
    },
    stop() {
      stoppedAt = performance.now();
      active = false;
      const done = new Promise<void>((resolve) => {
        endWaiter = resolve;
        // onend가 오지 않는 브라우저 대비: 1.5초 뒤에는 그냥 마무리
        setTimeout(resolve, 1500);
      });
      try {
        rec?.stop(); // stop은 마지막 결과까지 받아 적고 끝남 (abort는 버림)
      } catch {
        endWaiter?.();
      }
      return done.then(() => ({
        text: fullFinal(),
        durationSec: Math.max(0, (stoppedAt - startedAt) / 1000),
        restarts,
        error,
      }));
    },
    abort() {
      active = false;
      try {
        rec?.abort();
      } catch {
        /* 이미 끝남 */
      }
    },
  };
}

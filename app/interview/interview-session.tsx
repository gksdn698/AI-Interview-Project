"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  createRecorder,
  getSpeechSupport,
  type Recorder,
  type SpeechSupport,
} from "@/lib/speech";
import {
  type InterviewQuestion,
  type InterviewRole,
  type InterviewType,
} from "@/lib/questions";
import { PRESSURE_QUESTIONS_STORAGE_KEY, type InterviewMode } from "@/lib/interview-options";
import { isPressureQuestionSet } from "@/lib/pressure-questions";
import questionAudio from "@/data/question-audio.json";
import { questionAudioUrl } from "@/lib/question-audio";
import { pickKoreanVoice, splitSentences } from "@/lib/question-voice";
import { type AnswerMode } from "@/lib/practice-records";
import { FOLLOW_UP_ANSWER_MIN, followUpId, insertAfter, isFollowUpResponse } from "@/lib/follow-up";
import { isNetworkError, NETWORK_ERROR_MESSAGE, REQUEST_TIMEOUT_MESSAGE, toUserMessage } from "@/lib/user-error";
import { apiFailLevel, errorCodeOf, sendLog, startTimer } from "@/lib/logger";
import InterviewerAvatar, { PRESSURE_PANEL_MEMBERS } from "./interviewer-avatar";
import InterviewReport from "./interview-report";

type InterviewSessionProps = {
  role: InterviewRole;
  type: InterviewType;
  mode: InterviewMode;
  questions: InterviewQuestion[];
};

/** 면접 중 질문. AI 꼬리질문이면 followUpOf에 원래 질문 id가 들어 있습니다. */
type SessionQuestion = InterviewQuestion & { followUpOf?: string };

/** AI 꼬리질문 요청을 화면에서 기다리는 최대 시간. 서버는 flash-lite 5초 + 기본 모델 8초 안에 끝냅니다. */
const FOLLOW_UP_CLIENT_TIMEOUT_MS = 30_000;

/** 답변 한 개의 최대 글자 수. AI 피드백과 기록 저장이 받는 한도와 같습니다. */
const ANSWER_MAX = 5000;
/** 다음 질문으로 넘어간 직후 이 시간(ms) 동안은 다시 넘어가지 않습니다. */
const ADVANCE_COOLDOWN_MS = 500;

let supportCache: SpeechSupport | null = null;
const subscribeToSupport = () => () => {};
const getClientSupport = () => (supportCache ??= getSpeechSupport());
const getServerSupport = () => null;
const subscribeToPressureQuestions = () => () => {};
const getServerPressureQuestions = () => null;

function getClientPressureQuestions() {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(PRESSURE_QUESTIONS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parsePressureQuestions(value: string | null, role: InterviewRole, type: InterviewType) {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!isPressureQuestionSet(parsed)) return [];
    return parsed.questions.map((question) => ({ ...question, role, type }));
  } catch {
    return [];
  }
}

function formatTime(seconds: number) {
  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainder = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function combineAnswer(prefix: string, recognized: string) {
  return [prefix.trim(), recognized.trim()].filter(Boolean).join(" ");
}

export default function InterviewSession({ role, type, mode, questions }: InterviewSessionProps) {
  const support = useSyncExternalStore(subscribeToSupport, getClientSupport, getServerSupport);
  const pressureQuestionData = useSyncExternalStore(
    subscribeToPressureQuestions,
    getClientPressureQuestions,
    getServerPressureQuestions,
  );
  const pressureQuestions = useMemo(
    () => parsePressureQuestions(pressureQuestionData, role, type),
    [pressureQuestionData, role, type],
  );
  const baseQuestions = useMemo(
    () => (mode === "pressure" ? pressureQuestions : questions),
    [mode, pressureQuestions, questions],
  );
  // AI 꼬리질문. 원래 질문 id → 꼬리질문. 질문마다 하나씩만 받고, 원래 질문 바로 뒤에 끼워 넣습니다.
  const [followUps, setFollowUps] = useState<Record<string, SessionQuestion>>({});
  const sessionQuestions = useMemo<SessionQuestion[]>(
    () => baseQuestions.flatMap((base) => (followUps[base.id] ? [base, followUps[base.id]] : [base])),
    [baseQuestions, followUps],
  );
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [answerModes, setAnswerModes] = useState<AnswerMode[]>([]);
  const [currentAnswerMode, setCurrentAnswerMode] = useState<AnswerMode>("text");
  const [speechDurations, setSpeechDurations] = useState<number[]>([]);
  const [answer, setAnswer] = useState("");
  const [interimText, setInterimText] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [listening, setListening] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // 빈 답변으로 넘어가려 할 때 보여 줄 안내. "skip"은 건너뛰기 확인, "none"은 답변이 하나도 없어 끝낼 수 없음.
  const [emptyNotice, setEmptyNotice] = useState<"skip" | "none" | null>(null);
  const [speechMessage, setSpeechMessage] = useState<string | null>(null);
  const [speakingQuestion, setSpeakingQuestion] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);

  const recorder = useRef<Recorder | null>(null);
  // 지금 읽는 질문의 문장들. 중지하거나 새로 읽으면 바뀌므로, 지난 음성의 이벤트를 가려내는 데도 씁니다.
  const questionUtterances = useRef<SpeechSynthesisUtterance[] | null>(null);
  /** 지금 재생 중인, 미리 만든 음성 파일. */
  const questionPlayer = useRef<HTMLAudioElement | null>(null);
  const startedAt = useRef(0);
  const lastAdvanceAt = useRef(0);
  const followUpInFlight = useRef(false);
  const answerPrefix = useRef("");
  // 면접 시작부터 끝까지 걸린 시간 (interview_complete 로그용)
  const interviewTimer = useRef<(() => number) | null>(null);

  useEffect(() => {
    interviewTimer.current = startTimer();
  }, []);

  // 크롬은 음성 목록을 늦게 불러오므로, 듣기 버튼을 누르기 전에 미리 요청해 둡니다.
  useEffect(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
  }, []);

  useEffect(() => {
    if (!listening) return;
    const timerId = setInterval(() => {
      setElapsed((performance.now() - startedAt.current) / 1000);
    }, 200);
    return () => clearInterval(timerId);
  }, [listening]);

  useEffect(
    () => () => {
      recorder.current?.abort();
      questionPlayer.current?.pause();
      questionPlayer.current = null;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    },
    [],
  );

  const question = sessionQuestions[currentIndex];
  const canUseSpeech = support?.supported === true && support.secureContext;
  // 꼬리질문은 원래 질문을 했던 면접관이 이어서 묻습니다.
  const baseQuestionIndex = sessionQuestions.slice(0, currentIndex + 1).filter((item) => !item.followUpOf).length - 1;
  const activePanelIndex = Math.max(0, baseQuestionIndex) % PRESSURE_PANEL_MEMBERS.length;
  const canAskFollowUp =
    !!question &&
    !question.followUpOf &&
    !followUps[question.id] &&
    answer.trim().length >= FOLLOW_UP_ANSWER_MIN &&
    answer.length <= ANSWER_MAX;
  const interviewerStatus =
    mode === "pressure"
      ? listening
        ? "세 명의 면접관이 답변을 듣고 있어요."
        : speakingQuestion
          ? "이번 질문 담당 면접관이 질문하고 있어요."
          : finishing
            ? "면접관들이 답변을 정리하고 있어요."
            : "세 명의 면접관이 질문을 기다리고 있어요."
      : listening
        ? "답변을 듣고 있어요."
        : speakingQuestion
          ? "질문을 읽고 있어요."
          : finishing
            ? "답변을 정리하고 있어요."
            : "편하게 답변해 주세요.";

  if (mode === "pressure" && pressureQuestionData === null) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-12">
        <p role="status" className="text-center text-zinc-600 dark:text-zinc-300">
          준비된 압박 질문을 불러오는 중이에요…
        </p>
      </main>
    );
  }

  if (mode === "pressure" && sessionQuestions.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-12">
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <h1 className="text-xl font-bold">압박 질문을 불러오지 못했어요.</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-500">처음 화면으로 돌아가 압박면접을 다시 시작해 주세요.</p>
          <Link href="/" className="mt-5 inline-flex rounded-lg bg-orange-500 px-4 py-3 font-semibold text-white">
            처음 화면으로
          </Link>
        </section>
      </main>
    );
  }

  function stopQuestionSpeech() {
    questionPlayer.current?.pause();
    questionPlayer.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    questionUtterances.current = null;
    setSpeakingQuestion(false);
  }

  /** 미리 만든 음성 파일이 있으면 재생하고, 없거나 실패하면 브라우저 음성으로 읽습니다. */
  function speakQuestion() {
    const url = questionAudioUrl(questionAudio, question);
    if (!url) {
      speakWithBrowserVoice();
      return;
    }

    stopQuestionSpeech();
    setVoiceMessage(null);
    const player = new Audio(url);
    questionPlayer.current = player;
    setSpeakingQuestion(true);
    player.onended = () => {
      if (questionPlayer.current !== player) return;
      questionPlayer.current = null;
      setSpeakingQuestion(false);
    };
    // 파일을 못 불러오면 오류 이벤트와 play() 거부가 함께 올 수 있어, 먼저 온 것만 처리합니다.
    const fallBack = () => {
      if (questionPlayer.current !== player) return;
      questionPlayer.current = null;
      setSpeakingQuestion(false);
      speakWithBrowserVoice();
    };
    player.onerror = fallBack;
    player.play().catch(fallBack);
  }

  function speakWithBrowserVoice() {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      setVoiceMessage("이 브라우저는 질문 음성 읽기를 지원하지 않아요.");
      return;
    }

    const synthesis = window.speechSynthesis;
    setVoiceMessage(null);

    // 꼬리질문에는 답변 내용이 들어갈 수 있어 기기 내 음성만 고릅니다.
    // 온라인 음성은 읽을 글자를 브라우저 회사 서버로 보냅니다.
    const play = (localOnly: boolean) => {
      synthesis.cancel();
      const voice = pickKoreanVoice(synthesis.getVoices(), {
        speakerIndex: mode === "pressure" ? activePanelIndex : 0,
        localOnly,
      });
      const utterances = splitSentences(question.text).map((sentence) => {
        const utterance = new SpeechSynthesisUtterance(sentence);
        utterance.lang = "ko-KR";
        if (voice) utterance.voice = voice;
        return utterance;
      });
      questionUtterances.current = utterances;
      setSpeakingQuestion(true);

      utterances.forEach((utterance, index) => {
        utterance.onend = () => {
          if (questionUtterances.current !== utterances || index < utterances.length - 1) return;
          questionUtterances.current = null;
          setSpeakingQuestion(false);
        };
        utterance.onerror = (event) => {
          if (questionUtterances.current !== utterances) return;
          const canceled = event.error === "canceled" || event.error === "interrupted";
          // 온라인 음성이 실패하면 기기 내 음성으로 한 번 더 읽습니다.
          if (!canceled && voice && !voice.localService) {
            play(true);
            return;
          }
          questionUtterances.current = null;
          setSpeakingQuestion(false);
          if (!canceled) {
            synthesis.cancel();
            setVoiceMessage("질문 음성을 재생하지 못했어요. 브라우저의 음성 설정을 확인해 주세요.");
          }
        };
        synthesis.speak(utterance);
      });
    };

    try {
      play(Boolean(question.followUpOf));
    } catch (error) {
      questionUtterances.current = null;
      setSpeakingQuestion(false);
      setVoiceMessage(
        `질문 음성을 재생하지 못했어요: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  function startRecording() {
    stopQuestionSpeech();
    setErrorMessage(null);
    setSpeechMessage(null);
    setInterimText("");
    setElapsed(0);
    answerPrefix.current = answer.trim();
    startedAt.current = performance.now();

    const nextRecorder = createRecorder({
      lang: "ko-KR",
      onText: (finalText, interim) => {
        setAnswer(combineAnswer(answerPrefix.current, finalText));
        setInterimText(interim);
      },
      onError: (_code, message) => {
        setErrorMessage(message);
        recorder.current?.abort();
        recorder.current = null;
        setListening(false);
        setFinishing(false);
        setInterimText("");
        setElapsed(Math.max(0, (performance.now() - startedAt.current) / 1000));
      },
    });

    recorder.current = nextRecorder;
    setListening(true);

    try {
      nextRecorder.start();
    } catch (error) {
      nextRecorder.abort();
      recorder.current = null;
      setListening(false);
      setElapsed(Math.max(0, (performance.now() - startedAt.current) / 1000));
      setErrorMessage(
        `음성 인식을 시작하지 못했어요: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async function stopRecording() {
    const activeRecorder = recorder.current;
    if (!activeRecorder) return;

    setListening(false);
    setFinishing(true);
    try {
      const result = await activeRecorder.stop();
      const updatedAnswer = combineAnswer(answerPrefix.current, result.text);
      setAnswer(updatedAnswer);
      setCurrentAnswerMode((previous) =>
        previous === "text" && answerPrefix.current ? "text" : "voice",
      );
      setSpeechDurations((previous) => {
        const next = [...previous];
        next[currentIndex] = (next[currentIndex] ?? 0) + result.durationSec;
        return next;
      });
      setInterimText("");
      setElapsed(result.durationSec);
      setSpeechMessage(
        result.text.trim() ? null : "인식된 말이 없어요. 아래에 답변을 직접 입력해 주세요.",
      );
    } catch (error) {
      setErrorMessage(`음성 인식을 마치지 못했어요: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      recorder.current = null;
      setFinishing(false);
    }
  }

  async function requestFollowUp() {
    if (listening || finishing || followUpInFlight.current || !canAskFollowUp) return;
    if (isNetworkError(null)) {
      setFollowUpError(NETWORK_ERROR_MESSAGE);
      return;
    }
    followUpInFlight.current = true;
    stopQuestionSpeech();
    setFollowUpLoading(true);
    setFollowUpError(null);
    const parent = question;
    const parentIndex = currentIndex;
    const trimmedAnswer = answer.trim();
    const elapsedMs = startTimer();
    try {
      const response = await fetch("/api/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, type, mode, question: parent.text, answer: trimmedAnswer }),
        signal: AbortSignal.timeout(FOLLOW_UP_CLIENT_TIMEOUT_MS),
      });
      const payload: unknown = await response.json().catch(() => undefined);
      if (!response.ok || !isFollowUpResponse(payload)) {
        const serverMessage =
          typeof payload === "object" && payload !== null && "error" in payload ? payload.error : null;
        setFollowUpError(toUserMessage(serverMessage, "AI 꼬리질문을 만들지 못했어요. 그냥 다음 질문으로 넘어가도 돼요."));
        const errorCode = response.ok ? "invalid_response" : `http_${response.status}`;
        sendLog({ event: "ai_follow_up", level: apiFailLevel(response.status), durationMs: elapsedMs(), statusCode: response.status, errorCode });
        return;
      }
      sendLog({ event: "ai_follow_up", level: "info", durationMs: elapsedMs(), statusCode: response.status });

      // 지금 답변을 저장하고, 원래 질문 바로 뒤에 꼬리질문을 끼워 넣은 뒤 그 질문으로 넘어갑니다.
      const followUp: SessionQuestion = {
        id: followUpId(parent.id),
        role,
        type,
        text: payload.question.trim(),
        followUpOf: parent.id,
      };
      const savedAnswers = [...answers];
      savedAnswers[parentIndex] = trimmedAnswer;
      const savedModes = [...answerModes];
      savedModes[parentIndex] = currentAnswerMode;
      setAnswers(insertAfter(savedAnswers, parentIndex, ""));
      setAnswerModes(insertAfter(savedModes, parentIndex, "text"));
      setSpeechDurations((previous) => insertAfter(previous, parentIndex, 0));
      setFollowUps((previous) => ({ ...previous, [parent.id]: followUp }));
      setEmptyNotice(null);
      lastAdvanceAt.current = Date.now();
      setCurrentIndex(parentIndex + 1);
      setAnswer("");
      setCurrentAnswerMode("text");
      setElapsed(0);
      setErrorMessage(null);
      setSpeechMessage(null);
      setInterimText("");
    } catch (error) {
      const errorCode = errorCodeOf(error);
      sendLog({ event: "ai_follow_up", level: apiFailLevel(undefined, errorCode), durationMs: elapsedMs(), errorCode });
      setFollowUpError(
        isNetworkError(error)
          ? NETWORK_ERROR_MESSAGE
          : error instanceof Error && error.name === "TimeoutError"
            ? REQUEST_TIMEOUT_MESSAGE
            : "AI 꼬리질문을 만들지 못했어요. 그냥 다음 질문으로 넘어가도 돼요.",
      );
    } finally {
      followUpInFlight.current = false;
      setFollowUpLoading(false);
    }
  }

  function moveToNextQuestion(confirmedSkip = false) {
    if (listening || finishing || followUpLoading) return;
    // 버튼을 빠르게 두 번 눌러 다음 질문까지 넘어가지 않게, 방금 넘어간 직후의 클릭은 무시합니다.
    const now = Date.now();
    if (now - lastAdvanceAt.current < ADVANCE_COOLDOWN_MS) return;

    const isLast = currentIndex === sessionQuestions.length - 1;
    if (!answer.trim()) {
      const answeredBefore = answers.some((saved, index) => index !== currentIndex && saved.trim().length > 0);
      if (isLast && !answeredBefore) {
        setEmptyNotice("none");
        return;
      }
      if (!confirmedSkip) {
        setEmptyNotice("skip");
        return;
      }
    }
    setEmptyNotice(null);
    setFollowUpError(null);
    stopQuestionSpeech();
    lastAdvanceAt.current = now;

    const updatedAnswers = [...answers];
    updatedAnswers[currentIndex] = answer.trim();
    setAnswers(updatedAnswers);
    const updatedAnswerModes = [...answerModes];
    updatedAnswerModes[currentIndex] = currentAnswerMode;
    setAnswerModes(updatedAnswerModes);

    if (currentIndex === sessionQuestions.length - 1) {
      sendLog({ event: "interview_complete", durationMs: interviewTimer.current?.() });
      setCompleted(true);
      return;
    }

    const nextIndex = currentIndex + 1;
    setCurrentIndex(nextIndex);
    setAnswer(updatedAnswers[nextIndex] ?? "");
    setCurrentAnswerMode(updatedAnswerModes[nextIndex] ?? "text");
    setElapsed(0);
    setErrorMessage(null);
    setSpeechMessage(null);
    setInterimText("");
  }

  function restartInterview() {
    stopQuestionSpeech();
    setFollowUps({});
    setFollowUpError(null);
    setAnswers(baseQuestions.map(() => ""));
    setAnswerModes([]);
    setCurrentAnswerMode("text");
    setSpeechDurations([]);
    setCurrentIndex(0);
    setAnswer("");
    setElapsed(0);
    setCompleted(false);
    interviewTimer.current = startTimer();
    setErrorMessage(null);
    setEmptyNotice(null);
    setSpeechMessage(null);
  }

  if (completed) {
    return (
      <InterviewReport
        role={role}
        type={type}
        mode={mode}
        questions={sessionQuestions}
        answers={answers}
        answerModes={answerModes}
        speechDurations={speechDurations}
        onRestart={restartInterview}
      />
    );
  }

  return (
    <main className="min-h-screen w-full bg-[#f3f0e9] px-5 py-7 dark:bg-zinc-950 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="text-xl font-black tracking-tight text-orange-600">
            take2
          </Link>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-700 dark:text-orange-300">
              Interview Room
            </p>
            <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
              {role} · {type} · {mode === "pressure" ? "압박면접" : "일반 면접"}
            </p>
          </div>
        </header>

        <section className="mt-7 rounded-2xl bg-[#1f2d3d] p-5 text-white shadow-lg shadow-slate-900/10 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Interview Session</p>
              <p className="mt-1 font-semibold">면접이 진행 중이에요</p>
            </div>
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-semibold tabular-nums text-slate-200">
              {String(currentIndex + 1).padStart(2, "0")}{" "}
              <span className="text-slate-400">/ {String(sessionQuestions.length).padStart(2, "0")}</span>
            </span>
          </div>
          <div
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15"
            role="progressbar"
            aria-label="면접 진행률"
            aria-valuemin={0}
            aria-valuemax={sessionQuestions.length}
            aria-valuenow={currentIndex + 1}
          >
            <div
              className="h-full rounded-full bg-orange-400 transition-all"
              style={{ width: `${((currentIndex + 1) / sessionQuestions.length) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-right text-xs text-slate-400">전체 {sessionQuestions.length}개 질문</p>
        </section>

        <section className="mt-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
          {mode === "pressure" ? (
            <div className="rounded-2xl bg-[#1f2d3d] p-4 text-white sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-200">
                    Pressure Panel
                  </p>
                  <h2 className="mt-1 text-lg font-bold sm:text-xl">3대1 압박 면접</h2>
                </div>
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200">
                  PANEL × 3
                </span>
              </div>
              <p
                role="status"
                aria-live="polite"
                className="mt-3 flex items-center gap-2 text-sm text-slate-300"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    listening ? "interviewer-status-active bg-orange-400" : "bg-emerald-400"
                  }`}
                />
                {interviewerStatus}
              </p>
              <div className="mt-5 flex justify-center -space-x-11 sm:-space-x-4">
                {PRESSURE_PANEL_MEMBERS.map((member, index) => {
                  const asksCurrentQuestion = index === activePanelIndex;
                  return (
                    <div
                      key={member.title}
                      className={`relative w-[120px] shrink-0 text-center transition-transform sm:w-[152px] ${
                        asksCurrentQuestion ? "z-20 scale-[1.02]" : "z-0"
                      }`}
                    >
                      <div
                        className={`mx-auto h-[120px] w-[120px] rounded-full border-[3px] bg-white/90 p-1.5 shadow-lg sm:h-[152px] sm:w-[152px] ${
                          asksCurrentQuestion ? "border-orange-300" : "border-white/50"
                        } ${
                          listening ? "ring-2 ring-orange-400 ring-offset-2 ring-offset-[#1f2d3d]" : ""
                        }`}
                      >
                        <InterviewerAvatar
                          variant={member.variant}
                          speaking={speakingQuestion && asksCurrentQuestion}
                          listening={listening}
                        />
                      </div>
                      <p className="mt-2 text-[11px] font-semibold leading-tight text-white sm:text-sm">
                        {member.title}
                      </p>
                      <p className={`mt-1 text-[9px] sm:text-[10px] ${
                        asksCurrentQuestion ? "text-orange-200" : "text-slate-400"
                      }`}>
                        {asksCurrentQuestion ? "이번 질문 담당" : "면접 패널"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-5 rounded-2xl bg-[#f5f1ea] p-4 dark:bg-zinc-800">
              <div
                className={`h-28 w-28 shrink-0 rounded-full bg-orange-50 p-1 shadow-sm transition-shadow dark:bg-orange-950 sm:h-32 sm:w-32 ${
                  listening ? "ring-2 ring-orange-500 ring-offset-2 dark:ring-offset-zinc-800" : ""
                }`}
              >
                <InterviewerAvatar speaking={speakingQuestion} listening={listening} />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-bold">면접관</p>
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-2 flex items-center gap-2 text-sm text-zinc-500"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      listening ? "interviewer-status-active bg-orange-500" : "bg-emerald-500"
                    }`}
                  />
                  {interviewerStatus}
                </p>
              </div>
            </div>
          )}

          <div className="relative mt-5 rounded-2xl rounded-tl-sm bg-[#f5f1ea] p-5 dark:bg-zinc-800">
            <p className="flex items-center gap-2 text-sm font-semibold text-orange-600">
              질문 {currentIndex + 1}
              {question.followUpOf && (
                <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-bold text-white">AI 꼬리질문</span>
              )}
            </p>
            <h1 className="mt-2 text-2xl font-bold leading-relaxed sm:text-3xl">{question.text}</h1>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={speakingQuestion ? stopQuestionSpeech : speakQuestion}
              disabled={listening || finishing}
              aria-pressed={speakingQuestion}
              className="rounded-xl border border-orange-300 px-4 py-2.5 font-semibold text-orange-700 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-orange-800 dark:text-orange-300 dark:hover:bg-orange-950"
            >
              {speakingQuestion ? "질문 읽기 중지" : "면접관 질문 듣기"}
            </button>
            {questionAudioUrl(questionAudio, question) && (
              <p className="mt-2 text-xs text-zinc-500">면접관 목소리는 AI로 만든 음성이에요.</p>
            )}
            {voiceMessage && (
              <p role="alert" className="mt-2 text-sm text-amber-700 dark:text-amber-300">
                {voiceMessage}
              </p>
            )}
            {speakingQuestion && (
              <p role="status" aria-live="polite" className="mt-2 text-sm text-zinc-500">
                면접관이 질문하는 중이에요.
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {listening ? (
              <button
                type="button"
                onClick={stopRecording}
                className="rounded-xl bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700"
              >
                ■ 답변 끝
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                disabled={!canUseSpeech || finishing}
                className="rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {finishing
                  ? "마무리 중…"
                  : support === null
                    ? "브라우저 확인 중…"
                    : canUseSpeech
                      ? "● 답변 시작"
                      : "음성 인식 사용 불가"}
              </button>
            )}
            <span className="text-2xl font-semibold tabular-nums">{formatTime(elapsed)}</span>
          </div>

          {support === null && <p className="mt-3 text-sm text-zinc-500">브라우저의 음성 인식 지원 여부를 확인하고 있어요.</p>}
          {support && !support.supported && (
            <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
              이 브라우저는 음성 인식을 지원하지 않아요. 아래에 답변을 직접 입력해 주세요.
            </p>
          )}
          {support?.supported && !support.secureContext && (
            <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
              마이크를 사용하려면 HTTPS 또는 localhost로 접속해 주세요. 답변은 아래에 입력할 수 있어요.
            </p>
          )}
          {errorMessage && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {errorMessage} 아래에 답변을 직접 입력할 수도 있어요.
            </p>
          )}
          {speechMessage && <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">{speechMessage}</p>}

          <label htmlFor="answer" className="mt-6 block text-sm font-semibold">
            답변
          </label>
          <textarea
            id="answer"
            value={answer}
            onChange={(event) => {
              setAnswer(event.target.value);
              setEmptyNotice(null);
              setCurrentAnswerMode("text");
              setSpeechMessage(null);
            }}
            disabled={listening || finishing}
            placeholder="마이크를 사용할 수 없다면 여기에 답변을 입력하세요."
            rows={7}
            maxLength={ANSWER_MAX}
            aria-describedby="answer-count"
            className="mt-2 w-full resize-y rounded-xl border border-zinc-300 bg-transparent p-4 leading-7 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 disabled:opacity-70 dark:border-zinc-700 dark:focus:ring-orange-950"
          />
          <p
            id="answer-count"
            className={`mt-1 text-right text-xs ${answer.length > ANSWER_MAX ? "font-semibold text-red-600 dark:text-red-400" : "text-zinc-400"}`}
          >
            {answer.length.toLocaleString("ko-KR")} / {ANSWER_MAX.toLocaleString("ko-KR")}자
            {answer.length > ANSWER_MAX && " · 음성으로 길게 답해 제한을 넘었어요. AI 피드백을 받으려면 조금 줄여 주세요."}
          </p>
          {interimText && <p aria-live="polite" className="mt-2 text-sm text-zinc-500">인식 중: {interimText}</p>}
        </section>

        {emptyNotice === "skip" && (
          <div role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <p className="font-semibold">아직 답변이 없어요.</p>
            <p>답변을 말하거나 입력해 주세요. 어려운 질문이면 건너뛸 수 있지만, 건너뛴 질문은 분석과 AI 피드백에서 빠져요.</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setEmptyNotice(null)}
                className="rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-700"
              >
                답변하기
              </button>
              <button
                type="button"
                onClick={() => moveToNextQuestion(true)}
                className="rounded-lg border border-amber-400 px-4 py-2 font-semibold hover:bg-amber-100 dark:hover:bg-amber-900"
              >
                이 질문 건너뛰기
              </button>
            </div>
          </div>
        )}
        {emptyNotice === "none" && (
          <div role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm leading-6 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
            <p className="font-semibold">답변이 하나도 없어 면접을 마칠 수 없어요.</p>
            <p>이 질문에 답변을 말하거나 입력한 뒤 면접을 마쳐 주세요.</p>
          </div>
        )}

        {followUpError && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm leading-6 text-red-700 dark:bg-red-950 dark:text-red-300">
            {followUpError}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-start justify-end gap-3">
          {!question.followUpOf && !followUps[question.id] && (
            <div className="mr-auto max-w-xs">
              <button
                type="button"
                onClick={() => void requestFollowUp()}
                disabled={listening || finishing || followUpLoading || !canAskFollowUp}
                aria-describedby="follow-up-note"
                className="rounded-xl border border-orange-300 bg-orange-50 px-5 py-3 font-semibold text-orange-700 hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-200"
              >
                {followUpLoading ? "꼬리질문 만드는 중…" : "AI 꼬리질문 받기"}
              </button>
              <p id="follow-up-note" className="mt-1.5 text-xs leading-5 text-zinc-500">
                {answer.trim().length < FOLLOW_UP_ANSWER_MIN
                  ? `답변을 ${FOLLOW_UP_ANSWER_MIN}자 이상 쓰면 받을 수 있어요.`
                  : "누르면 이 질문과 답변이 Gemini로 전송돼요. 질문마다 한 번만 받을 수 있어요."}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => moveToNextQuestion()}
            disabled={listening || finishing || followUpLoading}
            className="rounded-xl bg-[#1f2d3d] px-6 py-3 font-semibold text-white hover:bg-[#2b4056] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            {currentIndex === sessionQuestions.length - 1 ? "면접 마치기" : "다음 질문"}
          </button>
        </div>
      </div>
    </main>
  );
}

"use client";

// FAQ 챗봇 대화창. /faq 화면 위쪽과 오른쪽 아래 떠 있는 버튼에서 함께 씁니다.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CHAT_MESSAGE_MAX, type ChatAnswer } from "@/lib/faq";

type Message =
  | { id: number; from: "user"; text: string }
  | { id: number; from: "bot"; answer: ChatAnswer & { aiUnavailable?: boolean } }
  | { id: number; from: "error"; text: string };

const EXAMPLES = ["로그인 안 해도 돼요?", "음성 답변이 안 돼요", "AI 피드백이 안 나와요"];

function isChatAnswer(value: unknown): value is ChatAnswer {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.found === "boolean" && typeof v.answer === "string" && Array.isArray(v.sources);
}

/** compact: 떠 있는 작은 창 / 기본: /faq 화면 안의 넓은 창 */
export default function FaqChat({
  compact = false,
  onNavigate,
}: {
  compact?: boolean;
  /** "참고한 FAQ" 링크를 눌렀을 때. 인자는 FAQ id. */
  onNavigate?: (faqId: string) => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, sending]);

  async function ask(question: string) {
    const trimmed = question.trim();
    if (!trimmed || sending) return;
    setText("");
    setSending(true);
    setMessages((old) => [...old, { id: nextId.current++, from: "user", text: trimmed }]);
    try {
      const response = await fetch("/api/faq-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || !isChatAnswer(body)) {
        const error =
          typeof body === "object" && body !== null && typeof (body as { error?: unknown }).error === "string"
            ? (body as { error: string }).error
            : "답변을 받지 못했어요. 잠시 후 다시 물어봐 주세요.";
        setMessages((old) => [...old, { id: nextId.current++, from: "error", text: error }]);
      } else {
        setMessages((old) => [...old, { id: nextId.current++, from: "bot", answer: body }]);
      }
    } catch {
      setMessages((old) => [
        ...old,
        { id: nextId.current++, from: "error", text: "인터넷 연결을 확인하고 다시 물어봐 주세요." },
      ]);
    } finally {
      setSending(false);
    }
  }

  const tooLong = text.trim().length > CHAT_MESSAGE_MAX;

  return (
    <div className={`flex flex-col ${compact ? "h-full" : "h-[26rem]"}`}>
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4" aria-live="polite">
        <BotBubble>
          안녕하세요! take2 이용 방법을 FAQ에서 찾아 알려 드려요. 궁금한 점을 물어보세요.
          <div className="mt-3 flex flex-wrap gap-1.5">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                disabled={sending}
                onClick={() => void ask(example)}
                className="rounded-full border border-orange-200 bg-white px-3 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-50 disabled:opacity-60 dark:border-orange-900 dark:bg-zinc-900 dark:text-orange-300"
              >
                {example}
              </button>
            ))}
          </div>
        </BotBubble>

        {messages.map((message) =>
          message.from === "user" ? (
            <div key={message.id} className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-md bg-orange-500 px-3.5 py-2 text-sm leading-6 text-white whitespace-pre-wrap break-words">
                {message.text}
              </p>
            </div>
          ) : message.from === "error" ? (
            <p key={message.id} role="alert" className="rounded-2xl bg-red-50 px-3.5 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {message.text}
            </p>
          ) : (
            <BotBubble key={message.id}>
              <p className="whitespace-pre-wrap">{message.answer.answer}</p>
              {message.answer.sources.length > 0 && (
                <div className="mt-2.5 border-t border-stone-200 pt-2 dark:border-zinc-700">
                  <p className="text-[11px] font-semibold text-zinc-500">
                    {message.answer.found ? "참고한 FAQ" : "관련 있어 보이는 FAQ"}
                  </p>
                  <ul className="mt-1 space-y-1">
                    {message.answer.sources.map((source) => (
                      <li key={source.id}>
                        <Link
                          href={`/faq#faq-${source.id}`}
                          onClick={() => onNavigate?.(source.id)}
                          className="text-xs font-semibold text-orange-700 underline-offset-2 hover:underline dark:text-orange-300"
                        >
                          {source.question} →
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </BotBubble>
          ),
        )}

        {sending && (
          <BotBubble>
            <span className="inline-flex gap-1" aria-label="답변을 찾는 중">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:300ms]" />
            </span>
          </BotBubble>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!tooLong) void ask(text);
        }}
        className="border-t border-stone-200 p-3 dark:border-zinc-800"
      >
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="궁금한 점을 적어 주세요"
            aria-label="챗봇에게 물어볼 내용"
            maxLength={CHAT_MESSAGE_MAX + 50}
            className={`min-w-0 flex-1 rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:bg-zinc-900 dark:focus:ring-orange-950 ${
              tooLong ? "border-red-400" : "border-stone-300 dark:border-zinc-700"
            }`}
          />
          <button
            type="submit"
            disabled={sending || !text.trim() || tooLong}
            className="shrink-0 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
          >
            보내기
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-4 text-zinc-500">
          {tooLong
            ? `${CHAT_MESSAGE_MAX}자까지 물어볼 수 있어요.`
            : "질문은 답을 찾기 위해 Google Gemini(국외)로 전송되며 저장하지 않아요. 이름·연락처 같은 개인정보는 쓰지 마세요."}
        </p>
      </form>
    </div>
  );
}

function BotBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#1f2d3d] text-[11px] font-black text-orange-300">
        t2
      </span>
      <div className="max-w-[85%] rounded-2xl rounded-tl-md bg-stone-100 px-3.5 py-2 text-sm leading-6 text-slate-800 dark:bg-zinc-800 dark:text-zinc-100">
        {children}
      </div>
    </div>
  );
}

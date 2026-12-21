"use client";

// FAQ 챗봇 (버튼으로 고르는 방식). 분류 → 질문을 누르면 FAQ에 적힌 답을 그대로 보여 줍니다.
// 입력창과 AI 호출이 없어서 질문이 밖으로 나가지 않고, 답은 항상 FAQ와 같습니다.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FAQ_CATEGORIES, groupFaqs, type Faq, type FaqCategory } from "@/lib/faq";
import { listFaqs } from "@/lib/faqs-db";

type Step =
  | { id: number; from: "user"; text: string }
  | { id: number; from: "bot"; kind: "menu" }
  | { id: number; from: "bot"; kind: "category"; category: FaqCategory }
  | { id: number; from: "bot"; kind: "answer"; faq: Faq };

/** 각 단계에서 id를 뺀 모양 (유니언의 종류마다 따로). */
type NewStep = Step extends infer S ? (S extends Step ? Omit<S, "id"> : never) : never;

type Load = { status: "loading" } | { status: "ready"; faqs: Faq[] } | { status: "error" };

export default function FaqChat({ onNavigate }: { onNavigate?: () => void }) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [steps, setSteps] = useState<Step[]>([{ id: 0, from: "bot", kind: "menu" }]);
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    listFaqs()
      // 관리자에게는 숨긴 FAQ도 오지만, 챗봇에는 공개된 것만 보여 줍니다.
      .then((faqs) => alive && setLoad({ status: "ready", faqs: faqs.filter((faq) => faq.isPublished) }))
      .catch(() => alive && setLoad({ status: "error" }));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [steps]);

  const groups = load.status === "ready" ? groupFaqs(load.faqs) : [];
  const categories = FAQ_CATEGORIES.filter((category) => groups.some((group) => group.category === category));
  const faqsIn = (category: FaqCategory) => groups.find((group) => group.category === category)?.faqs ?? [];

  function push(...next: NewStep[]) {
    setSteps((old) => [...old, ...next.map((step) => ({ ...step, id: nextId.current++ }) as Step)]);
  }
  const pickCategory = (category: FaqCategory) =>
    push({ from: "user", text: category }, { from: "bot", kind: "category", category });
  const pickFaq = (faq: Faq) => push({ from: "user", text: faq.question }, { from: "bot", kind: "answer", faq });
  const backToMenu = () => push({ from: "user", text: "처음으로" }, { from: "bot", kind: "menu" });

  const lastId = steps[steps.length - 1].id;

  return (
    <div ref={listRef} className="h-full space-y-3 overflow-y-auto overscroll-contain p-4" aria-live="polite">
      {steps.map((step) => {
        const active = step.id === lastId;
        if (step.from === "user") {
          return (
            <div key={step.id} className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-md bg-orange-500 px-3.5 py-2 text-sm leading-6 text-white">{step.text}</p>
            </div>
          );
        }

        if (step.kind === "menu") {
          return (
            <BotBubble key={step.id}>
              <p>{step.id === 0 ? "안녕하세요! take2 이용 방법을 알려 드려요. 궁금한 분야를 골라 주세요." : "궁금한 분야를 골라 주세요."}</p>
              {load.status === "loading" && <p className="mt-2 text-xs text-zinc-500">불러오는 중…</p>}
              {load.status === "error" && (
                <p className="mt-2 text-xs text-red-600">FAQ를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>
              )}
              {load.status === "ready" && categories.length === 0 && (
                <p className="mt-2 text-xs text-zinc-500">아직 등록된 FAQ가 없어요.</p>
              )}
              {active && categories.length > 0 && (
                <Choices>
                  {categories.map((category) => (
                    <Choice key={category} onClick={() => pickCategory(category)}>
                      {category}
                    </Choice>
                  ))}
                </Choices>
              )}
            </BotBubble>
          );
        }

        if (step.kind === "category") {
          return (
            <BotBubble key={step.id}>
              <p>{step.category}에 대해 많이 묻는 질문이에요.</p>
              {active && (
                <Choices vertical>
                  {faqsIn(step.category).map((faq) => (
                    <Choice key={faq.id} onClick={() => pickFaq(faq)} wide>
                      {faq.question}
                    </Choice>
                  ))}
                  <Choice onClick={backToMenu} quiet>
                    ← 처음으로
                  </Choice>
                </Choices>
              )}
            </BotBubble>
          );
        }

        return (
          <BotBubble key={step.id}>
            <p className="whitespace-pre-wrap break-words">{step.faq.answer}</p>
            {active && (
              <>
                <Choices>
                  <Choice onClick={() => pickCategory(step.faq.category)}>{step.faq.category} 다른 질문</Choice>
                  <Choice onClick={backToMenu} quiet>
                    처음으로
                  </Choice>
                </Choices>
                <Link
                  href={`/faq#faq-${step.faq.id}`}
                  onClick={onNavigate}
                  className="mt-2 inline-block text-xs font-semibold text-orange-700 underline-offset-2 hover:underline dark:text-orange-300"
                >
                  FAQ 전체 목록 보기 →
                </Link>
              </>
            )}
          </BotBubble>
        );
      })}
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

function Choices({ children, vertical = false }: { children: React.ReactNode; vertical?: boolean }) {
  return <div className={`mt-3 flex gap-1.5 ${vertical ? "flex-col items-stretch" : "flex-wrap"}`}>{children}</div>;
}

function Choice({
  children,
  onClick,
  wide = false,
  quiet = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  wide?: boolean;
  quiet?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border text-xs font-semibold transition ${wide ? "rounded-xl px-3 py-2 text-left leading-5" : "rounded-full px-3 py-1.5"} ${
        quiet
          ? "border-stone-300 bg-transparent text-zinc-500 hover:bg-white dark:border-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-900"
          : "border-orange-200 bg-white text-orange-700 hover:bg-orange-50 dark:border-orange-900 dark:bg-zinc-900 dark:text-orange-300 dark:hover:bg-orange-950"
      }`}
    >
      {children}
    </button>
  );
}

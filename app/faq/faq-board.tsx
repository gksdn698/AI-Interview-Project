"use client";

// /faq: FAQ 챗봇, 검색, 분류별 FAQ 목록. 관리자는 여기서 FAQ를 추가·수정·숨김·삭제합니다.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import FaqChat from "@/app/faq-chat";
import { AdminBar, useCommunityViewer } from "@/app/community/community-shell";
import {
  FAQ_ANSWER_MAX,
  FAQ_CATEGORIES,
  FAQ_QUESTION_MAX,
  groupFaqs,
  searchFaqs,
  validateFaq,
  type Faq,
  type FaqCategory,
  type FaqField,
  type FaqInput,
} from "@/lib/faq";
import { createFaq, deleteFaq, listFaqs, updateFaq } from "@/lib/faqs-db";

type Load = { status: "loading" } | { status: "ready"; faqs: Faq[] } | { status: "error"; message: string };

export default function FaqBoard() {
  const { viewer } = useCommunityViewer();
  const isAdmin = Boolean(viewer?.isAdmin);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | "new" | null>(null);

  const reload = useCallback(async () => {
    try {
      setLoad({ status: "ready", faqs: await listFaqs() });
    } catch (e) {
      setLoad({ status: "error", message: e instanceof Error ? e.message : "FAQ를 불러오지 못했어요." });
    }
  }, []);

  const openFaq = useCallback((id: string) => {
    setQuery("");
    setOpenIds((old) => new Set(old).add(id));
    // 펼친 뒤에 그 위치로 내려갑니다.
    window.setTimeout(() => document.getElementById(`faq-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }, []);

  // 처음과 로그인 상태가 바뀔 때(관리자는 숨긴 FAQ도 보임) 새로 읽습니다.
  // 챗봇 링크(/faq#faq-아이디)로 들어왔으면 다 읽은 뒤 그 FAQ를 펼칩니다.
  useEffect(() => {
    let alive = true;
    listFaqs()
      .then((faqs) => {
        if (!alive) return;
        setLoad({ status: "ready", faqs });
        const match = window.location.hash.match(/^#faq-(.+)$/);
        if (match) openFaq(decodeURIComponent(match[1]));
      })
      .catch((e: unknown) => alive && setLoad({ status: "error", message: e instanceof Error ? e.message : "FAQ를 불러오지 못했어요." }));
    return () => {
      alive = false;
    };
  }, [isAdmin, openFaq]);

  const toggle = (id: string) =>
    setOpenIds((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const faqs = load.status === "ready" ? load.faqs : [];
  const shown = searchFaqs(faqs, query);
  const groups = groupFaqs(shown);

  return (
    <>
      <div className="mt-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">Help center</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">자주 묻는 질문</h1>
        <p className="mt-2 text-sm text-zinc-500">챗봇에게 물어보거나, 아래 목록에서 찾아보세요.</p>
      </div>

      {isAdmin && (
        <AdminBar>
          FAQ를 추가·수정·숨김·삭제할 수 있어요. 챗봇은 공개된 FAQ로만 답해요.
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="ml-auto rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-600"
          >
            + FAQ 추가
          </button>
        </AdminBar>
      )}

      <section className="mt-5 overflow-hidden rounded-[2rem] border border-stone-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3 bg-[#1f2d3d] px-5 py-3.5 text-white">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-orange-500 text-xs font-black">t2</span>
          <div>
            <p className="text-sm font-bold">FAQ 챗봇</p>
            <p className="text-[11px] text-slate-300">아래 FAQ에 있는 내용으로만 답해요</p>
          </div>
        </div>
        <FaqChat onNavigate={openFaq} />
      </section>

      {editing === "new" && (
        <FaqForm
          onCancel={() => setEditing(null)}
          onSave={async (input) => {
            await createFaq(input);
            setEditing(null);
            await reload();
          }}
        />
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">FAQ 목록</h2>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="검색어를 입력하세요"
          aria-label="FAQ 검색"
          className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 sm:w-72 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-orange-950"
        />
      </div>

      {load.status === "loading" ? (
        <p className="mt-4 rounded-[2rem] border border-stone-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
          불러오는 중…
        </p>
      ) : load.status === "error" ? (
        <p role="alert" className="mt-4 rounded-[2rem] border border-stone-200 bg-white p-8 text-center text-sm text-red-600 dark:border-zinc-800 dark:bg-zinc-900">
          {load.message}
        </p>
      ) : groups.length === 0 ? (
        <p className="mt-4 rounded-[2rem] border border-stone-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
          {query ? "검색 결과가 없어요. 챗봇에게 물어보세요." : "아직 FAQ가 없어요."}
        </p>
      ) : (
        <div className="mt-4 space-y-6">
          {groups.map((group) => (
            <section key={group.category}>
              <h3 className="mb-2 text-sm font-bold text-orange-700 dark:text-orange-300">{group.category}</h3>
              <ul className="divide-y divide-stone-200 overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                {group.faqs.map((faq) =>
                  editing === faq.id ? (
                    <li key={faq.id} id={`faq-${faq.id}`} className="p-2">
                      <FaqForm
                        existing={faq}
                        onCancel={() => setEditing(null)}
                        onSave={async (input) => {
                          await updateFaq(faq.id, input);
                          setEditing(null);
                          await reload();
                        }}
                        onDelete={async () => {
                          await deleteFaq(faq.id);
                          setEditing(null);
                          await reload();
                        }}
                      />
                    </li>
                  ) : (
                    <FaqItem
                      key={faq.id}
                      faq={faq}
                      open={openIds.has(faq.id) || Boolean(query.trim())}
                      onToggle={() => toggle(faq.id)}
                      onEdit={isAdmin ? () => setEditing(faq.id) : undefined}
                    />
                  ),
                )}
              </ul>
            </section>
          ))}
        </div>
      )}

      <p className="mt-8 text-center text-sm text-zinc-500">
        찾는 답이 없나요? 개인정보 처리방침에 있는{" "}
        <Link href="/privacy" className="font-semibold text-orange-700 underline underline-offset-4 dark:text-orange-300">
          문의 이메일
        </Link>
        로 알려 주세요.
      </p>
    </>
  );
}

function FaqItem({ faq, open, onToggle, onEdit }: { faq: Faq; open: boolean; onToggle: () => void; onEdit?: () => void }) {
  return (
    <li id={`faq-${faq.id}`} className="scroll-mt-24">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-stone-50 dark:hover:bg-zinc-800"
      >
        <span className="font-black text-orange-500">Q</span>
        <span className="flex-1 font-semibold">
          {faq.question}
          {!faq.isPublished && (
            <span className="ml-2 rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-600 dark:bg-zinc-700 dark:text-zinc-300">
              숨김
            </span>
          )}
        </span>
        <span aria-hidden="true" className={`text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}>
          ⌄
        </span>
      </button>
      {open && (
        <div className="flex gap-3 bg-stone-50 px-5 py-4 text-sm leading-7 dark:bg-zinc-800/60">
          <span className="font-black text-slate-400">A</span>
          <div className="flex-1">
            <p className="whitespace-pre-wrap break-words">{faq.answer}</p>
            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="mt-3 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                수정
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function FaqForm({
  existing,
  onSave,
  onCancel,
  onDelete,
}: {
  existing?: Faq;
  onSave: (input: FaqInput) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
}) {
  const [category, setCategory] = useState<FaqCategory>(existing?.category ?? FAQ_CATEGORIES[0]);
  const [question, setQuestion] = useState(existing?.question ?? "");
  const [answer, setAnswer] = useState(existing?.answer ?? "");
  const [sortOrder, setSortOrder] = useState(String(existing?.sortOrder ?? 100));
  const [isPublished, setIsPublished] = useState(existing?.isPublished ?? true);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const input: FaqInput = { category, question, answer, sortOrder: Number(sortOrder), isPublished };
  const errors = validateFaq(input);
  const show = (field: FaqField) => (submitted ? errors[field] : undefined);

  async function run(action: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했어요.");
      setBusy(false);
    }
  }

  const field =
    "mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-orange-950";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
        if (Object.keys(errors).length === 0 && !busy) void run(() => onSave(input));
      }}
      className="mt-5 space-y-4 rounded-3xl border-2 border-orange-300 bg-white p-5 dark:border-orange-800 dark:bg-zinc-900"
    >
      <p className="text-sm font-bold">{existing ? "FAQ 수정" : "새 FAQ"}</p>
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <label className="text-sm font-semibold">
          분류
          <select value={category} onChange={(e) => setCategory(e.target.value as FaqCategory)} className={field}>
            {FAQ_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          순서
          <input type="number" min={0} max={9999} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className={field} />
          {show("sortOrder") && <span className="mt-1 block text-xs font-normal text-red-600">{show("sortOrder")}</span>}
        </label>
      </div>
      <label className="block text-sm font-semibold">
        질문 <span className="font-normal text-zinc-400">({question.trim().length}/{FAQ_QUESTION_MAX})</span>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={FAQ_QUESTION_MAX + 20} className={field} />
        {show("question") && <span className="mt-1 block text-xs font-normal text-red-600">{show("question")}</span>}
      </label>
      <label className="block text-sm font-semibold">
        답변 <span className="font-normal text-zinc-400">({answer.trim().length.toLocaleString("ko-KR")}/{FAQ_ANSWER_MAX.toLocaleString("ko-KR")})</span>
        <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={5} className={`${field} resize-y leading-6`} />
        {show("answer") && <span className="mt-1 block text-xs font-normal text-red-600">{show("answer")}</span>}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4 accent-orange-500" />
        공개 <span className="text-xs text-zinc-500">(끄면 목록과 챗봇에서 숨겨요)</span>
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {onDelete &&
          (confirmDelete ? (
            <>
              <span className="text-sm font-semibold text-red-700 dark:text-red-300">정말 지울까요?</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(onDelete)}
                className="rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                지우기
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-zinc-700">
                아니요
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="rounded-xl border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 dark:border-red-900 dark:text-red-300"
            >
              삭제
            </button>
          ))}
        <span className="flex-1" />
        <button type="button" onClick={onCancel} className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold dark:border-zinc-700">
          취소
        </button>
        <button type="submit" disabled={busy} className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60">
          {busy ? "저장하는 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}

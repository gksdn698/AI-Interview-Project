// FAQ DB 읽기·쓰기 (브라우저 전용). 권한은 DB의 RLS 정책이 최종 판단합니다 (쓰기는 관리자만).

import { getSupabase } from "@/lib/supabase";
import { FAQ_COLUMNS, parseFaq, toFaqRow, validateFaq, type Faq, type FaqInput } from "@/lib/faq";

function requireSupabase() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("FAQ를 지금 쓸 수 없어요.");
  return supabase;
}

function toUserError(error: { code?: string }): Error {
  if (error.code === "42501") return new Error("FAQ는 관리자만 고칠 수 있어요.");
  if (error.code === "23514") return new Error("입력한 내용이 규칙에 맞지 않아요. 다시 확인해 주세요.");
  return new Error("FAQ를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
}

/** 공개된 FAQ. 관리자에게는 숨긴 FAQ도 함께 옵니다 (RLS). */
export async function listFaqs(): Promise<Faq[]> {
  const { data, error } = await requireSupabase()
    .from("faqs")
    .select(FAQ_COLUMNS)
    .order("category")
    .order("sort_order");
  if (error) throw new Error("FAQ를 불러오지 못했어요.");
  return (data ?? []).map(parseFaq).filter((faq): faq is Faq => faq !== null);
}

function assertValid(input: FaqInput) {
  const errors = validateFaq(input);
  const first = Object.values(errors)[0];
  if (first) throw new Error(first);
}

export async function createFaq(input: FaqInput): Promise<void> {
  assertValid(input);
  const { error } = await requireSupabase().from("faqs").insert(toFaqRow(input));
  if (error) throw toUserError(error);
}

export async function updateFaq(id: string, input: FaqInput): Promise<void> {
  assertValid(input);
  const { data, error } = await requireSupabase().from("faqs").update(toFaqRow(input)).eq("id", id).select("id");
  if (error) throw toUserError(error);
  if (!data?.length) throw new Error("FAQ는 관리자만 고칠 수 있어요.");
}

export async function deleteFaq(id: string): Promise<void> {
  const { data, error } = await requireSupabase().from("faqs").delete().eq("id", id).select("id");
  if (error) throw toUserError(error);
  if (!data?.length) throw new Error("FAQ는 관리자만 지울 수 있어요.");
}

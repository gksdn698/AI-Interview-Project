// 계정(선택 기능): 구글 로그인, 첫 로그인 시 닉네임과 동의 받기, 로그아웃.
// 테이블 구조와 권한은 supabase/migrations/ 아래 SQL 마이그레이션 참고.
// 구글에서 받은 이름과 프로필 사진은 쓰지도 저장하지도 않습니다.

import { getSupabase } from "@/lib/supabase";
import { sendLog } from "@/lib/logger";

/** 개인정보 처리방침 버전. /privacy 내용을 바꾸면 올리고, 다시 동의를 받습니다. */
export const PRIVACY_VERSION = "2026-12-v10";

export type AccountState =
  | { status: "loading" }
  | { status: "disabled" } // 환경변수 없음: 로그인 기능 숨김
  | { status: "signed-out" }
  | { status: "needs-onboarding"; userId: string; nickname: string | null }
  | {
      status: "ready";
      userId: string;
      nickname: string;
      practiceSync: boolean;
      practiceContent: boolean;
      /** 관리자 메뉴 표시용. 실제 권한은 DB의 RLS 정책(public.is_admin())이 확인합니다. */
      isAdmin: boolean;
    };

export const NICKNAME_MAX = 20;

export function validateNickname(raw: string): string | null {
  const v = raw.trim();
  if (v.length < 1) return "닉네임을 입력해 주세요.";
  if (v.length > NICKNAME_MAX) return `닉네임은 ${NICKNAME_MAX}자까지 쓸 수 있어요.`;
  return null;
}

/** 로그인 상태와 가입 완료 여부를 읽습니다. */
export async function loadAccount(): Promise<AccountState> {
  const supabase = getSupabase();
  if (!supabase) return { status: "disabled" };

  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return { status: "signed-out" };

  const [profileRes, consentRes, adminRes] = await Promise.all([
    supabase.from("profiles").select("nickname").eq("id", user.id).maybeSingle(),
    supabase.from("consents").select("purpose").eq("user_id", user.id).is("withdrawn_at", null),
    supabase.rpc("is_admin"),
  ]);
  if (profileRes.error) throw profileRes.error;
  if (consentRes.error) throw consentRes.error;

  const active = new Set((consentRes.data ?? []).map((c) => c.purpose as string));
  const nickname = (profileRes.data?.nickname as string | undefined) ?? null;

  if (!nickname || !active.has("service")) {
    return { status: "needs-onboarding", userId: user.id, nickname };
  }
  return {
    status: "ready",
    userId: user.id,
    nickname,
    practiceSync: active.has("practice_sync"),
    practiceContent: active.has("practice_content"),
    // 관리자 확인이 실패해도(예: 마이그레이션 적용 전) 로그인은 그대로 두고 일반 사용자로 봅니다.
    isAdmin: !adminRes.error && adminRes.data === true,
  };
}

/** 구글 로그인 화면으로 이동합니다. 로그인 후 /auth/callback을 거쳐 next로 돌아옵니다. */
export async function signInWithGoogle(next = "/") {
  const supabase = getSupabase();
  if (!supabase) throw new Error("로그인 기능이 설정되지 않았어요.");
  sendLog({ event: "login_start" });
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    // email 외에 이름·사진은 쓰지 않으므로 기본 범위만 요청합니다.
    // select_account: 이미 구글에 로그인돼 있어도 계정 선택 화면을 띄워, 어떤 계정으로 들어갈지 직접 고르게 합니다.
    options: { redirectTo, scopes: "openid email", queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
}

export async function signOut() {
  const supabase = getSupabase();
  await supabase?.auth.signOut();
}

/**
 * 회원 탈퇴: 계정을 지우면 닉네임, 동의 기록, 연습 기록, 작성한 글, 관리자 권한이 DB에서 함께 삭제됩니다
 * (on delete cascade). 관리자 활동 기록(admin_audit_log)만 보유 기간 1년 동안 남습니다.
 */
export async function deleteMyAccount() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("지금은 탈퇴할 수 없어요. 잠시 후 다시 시도해 주세요.");
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw new Error("탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요.");
  // 계정이 이미 지워져 서버 로그아웃은 실패할 수 있으니, 이 브라우저의 로그인 정보만 지웁니다.
  await supabase.auth.signOut({ scope: "local" });
}

/** 첫 로그인: 필수 동의와 두 가지 선택 동의를 받고 닉네임을 저장합니다. */
export async function completeOnboarding(input: {
  nickname: string;
  practiceSync: boolean;
  practiceContent: boolean;
}) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("로그인 기능이 설정되지 않았어요.");
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error("로그인이 풀렸어요. 다시 로그인해 주세요.");

  const nickname = input.nickname.trim();
  const problem = validateNickname(nickname);
  if (problem) throw new Error(problem);

  const { data: existing, error: readError } = await supabase
    .from("consents")
    .select("purpose")
    .eq("user_id", userId)
    .is("withdrawn_at", null);
  if (readError) throw readError;
  const active = new Set((existing ?? []).map((c) => c.purpose as string));

  // user_id, agreed_at은 DB 기본값(auth.uid(), now())으로 채워집니다.
  const toInsert: { purpose: string; version: string; age_confirmed: boolean }[] = [];
  if (!active.has("service")) toInsert.push({ purpose: "service", version: PRIVACY_VERSION, age_confirmed: true });
  if (input.practiceSync && !active.has("practice_sync"))
    toInsert.push({ purpose: "practice_sync", version: PRIVACY_VERSION, age_confirmed: false });
  if (input.practiceContent && !active.has("practice_content"))
    toInsert.push({ purpose: "practice_content", version: PRIVACY_VERSION, age_confirmed: false });
  if (toInsert.length) {
    const { error } = await supabase.from("consents").insert(toInsert);
    if (error) throw error;
  }

  // 프로필: 없으면 만들고, 있으면 닉네임만 바꿉니다 (id 컬럼은 수정 권한이 없어 upsert를 쓰지 않음).
  const { data: profile, error: profileReadError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (profileReadError) throw profileReadError;
  const { error: profileError } = profile
    ? await supabase.from("profiles").update({ nickname }).eq("id", userId)
    : await supabase.from("profiles").insert({ id: userId, nickname });
  if (profileError) throw profileError;
}

async function setOptionalConsent(purpose: "practice_sync" | "practice_content", enabled: boolean) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("로그인 기능이 설정되지 않았어요.");

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error("로그인이 풀렸어요. 다시 로그인해 주세요.");

  if (enabled) {
    const { data: existing, error: readError } = await supabase
      .from("consents")
      .select("id")
      .eq("user_id", userId)
      .eq("purpose", purpose)
      .is("withdrawn_at", null)
      .maybeSingle();
    if (readError) throw readError;
    if (existing) return;

    const { error } = await supabase.from("consents").insert({
      purpose,
      version: PRIVACY_VERSION,
      age_confirmed: false,
    });
    if (error) throw error;
    return;
  }

  const { error } = await supabase.rpc("withdraw_consent", { p_purpose: purpose });
  if (error) throw error;
}

export function setPracticeSyncConsent(enabled: boolean) {
  return setOptionalConsent("practice_sync", enabled);
}

export function setPracticeContentConsent(enabled: boolean) {
  return setOptionalConsent("practice_content", enabled);
}

/** 외부 주소로 튕겨 나가지 않도록 같은 사이트 경로만 허용 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

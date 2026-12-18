// Supabase 브라우저 클라이언트.
// - 로그인은 선택 기능이라, 환경변수가 없으면 null을 돌려주고 앱은 로그인 없이 그대로 동작합니다.
// - 여기서는 publishable 키만 씁니다. 데이터 보호는 DB의 RLS 정책이 맡습니다.
//   secret(service_role) 키는 이 파일이나 NEXT_PUBLIC_ 환경변수에 절대 넣지 않습니다.

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** 브라우저에서만 호출하세요. 설정이 없으면 null. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured || typeof window === "undefined") return null;
  client ??= createBrowserClient(url!, key!);
  return client;
}

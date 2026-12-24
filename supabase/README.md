# supabase/

**Supabase(인증과 DB) 설정**을 두는 폴더입니다. Supabase CLI(`supabase init`)가 이 폴더를 사용합니다.

## 쓰는 기능

- **Auth**: 구글 로그인 (선택형, 로그인 없이도 모든 핵심 기능 사용 가능)
- **DB**: `profiles`(닉네임), `practice_records`(분석 수치) 테이블

## 설정할 것

- Supabase 대시보드에서 Google 로그인 켜기
- Google Cloud Console에서 OAuth 클라이언트 만들기
- 리디렉션 주소에 로컬 주소와 Vercel 배포 주소 등록

## 규칙

- `service_role` 키는 절대 브라우저 코드나 GitHub에 올리지 않습니다.
- 모든 테이블에 RLS를 켭니다.

## 서비스 로그 (`service_logs`)

- 브라우저 → Edge Function `log-event` → `service_logs` 순서로 저장합니다. 브라우저는 테이블에 직접 쓰지 못합니다.
- 보내는 함수: `lib/logger.ts`의 `sendLog()`. 첫 접속·화면 이동·잡히지 않은 오류는 `instrumentation-client.ts`가 보냅니다.
- 저장 항목: 이벤트명, 레벨, 경로, 처리 시간, 상태 코드, 오류 코드, 발생 시간. 사용자 식별값과 입력 원문은 저장하지 않습니다.
- 이벤트 허용 목록은 `lib/logger.ts`와 `functions/log-event/index.ts` 두 곳에 있습니다 (`npm test`가 둘이 같은지 확인).
- 배포: `supabase functions deploy log-event --no-verify-jwt` (또는 대시보드에서 붙여 넣고 "Verify JWT" 끄기).
- 비밀값: `LOG_ALLOWED_ORIGINS`, `LOG_IP_SALT` (Edge Functions > Secrets). service_role 키는 Supabase가 함수에 자동으로 넣어 줍니다.
- 보유: 로그 90일, 빈도 제한 카운터 1일 (pg_cron `purge-old-service-logs`).

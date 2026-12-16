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

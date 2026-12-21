# supabase/migrations/

**DB 테이블과 보안 규칙을 만드는 SQL 파일**을 순서대로 두는 폴더입니다.
파일 이름 앞의 날짜·번호 순서대로 실행됩니다.

## 파일

| 파일 | 내용 |
| --- | --- |
| `20261218000000_init_practice_tables.sql` | 테이블 4개, 제약조건, 권한, RLS 정책, 동의 철회·회원 탈퇴 함수 |
| `20261218000100_retention_job.sql` | 연습 기록 1년 보유 후 자동 파기 (pg_cron, 매일 04:00 KST) |
| `20261218000200_practice_content_history.sql` | 질문·답변·AI 피드백 별도 동의, 저장 컬럼, RLS 정책, 동의 철회 시 항목별 삭제 |
| `20261221000000_admins.sql` | 관리자 목록 `admins`, 관리자 확인 함수 `is_admin()` |

Supabase 프로젝트 `take2`(서울 리전)에는 네 파일이 모두 적용되어 있습니다. 새 프로젝트는 대시보드에서 pg_cron을 켠 뒤 모든 파일을 날짜순으로 실행합니다.

## 테이블

| 테이블 | 컬럼 |
| --- | --- |
| `profiles` | `id`(Auth 사용자 id), `nickname`, `created_at`, `updated_at` |
| `consents` | `id`, `user_id`, `purpose`(`service` / `practice_sync` / `practice_content`), `version`, `age_confirmed`, `agreed_at`, `withdrawn_at` |
| `practice_sessions` | `id`, `user_id`, `role`, `interview_type`, `mode`, `question_count`, 분석 수치, `ai_feedback_summary`, `created_at` |
| `practice_records` | `id`, `session_id`, `user_id`, `question_order`, `question_id`, `answer_mode`, 분석 수치, `question_text`, `answer_text`, `feedback`(JSON), `created_at` |
| `admins` | `user_id`(Auth 사용자 id), `note`(메모), `created_at` |

## 규칙

- 모든 테이블에 RLS를 켜고, 본인 행만 읽고 씁니다. 비로그인(anon)은 접근할 수 없습니다.
- `admins`는 앱에서 읽거나 쓸 수 없습니다. 관리자 지정·해제는 SQL Editor에서만 하고, 관리자 여부는 `is_admin()` 함수로만 확인합니다.
- 분석 수치는 `practice_sync`, 질문·답변 텍스트와 AI 피드백은 `practice_content` 동의가 유효할 때만 저장됩니다. 두 동의는 별도로 선택할 수 있습니다.
- `auth.users` 삭제(회원 탈퇴) 시 모든 테이블이 함께 삭제됩니다 (`on delete cascade`). 논리 삭제는 쓰지 않습니다.

## 저장하지 않는 것

- 음성 파일, 압박면접 생성 질문, 실명, 프로필 사진, 생년월일

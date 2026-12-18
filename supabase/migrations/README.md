# supabase/migrations/

**DB 테이블과 보안 규칙을 만드는 SQL 파일**을 순서대로 두는 폴더입니다.
파일 이름 앞의 날짜·번호 순서대로 실행됩니다.

## 파일

| 파일 | 내용 |
| --- | --- |
| `20261218000000_init_practice_tables.sql` | 테이블 4개, 제약조건, 권한, RLS 정책, 동의 철회·회원 탈퇴 함수 |
| `20261218000100_retention_job.sql` | 연습 기록 1년 보유 후 자동 파기 (pg_cron, 매일 04:00 KST) |

Supabase 프로젝트 `take2`(서울 리전)에 2026-12-18 적용됨. 새 프로젝트에 적용할 때는 대시보드에서 pg_cron을 켠 뒤 SQL Editor에서 순서대로 실행합니다.

## 테이블

| 테이블 | 컬럼 |
| --- | --- |
| `profiles` | `id`(Auth 사용자 id), `nickname`, `created_at`, `updated_at` |
| `consents` | `id`, `user_id`, `purpose`(`service` / `practice_sync`), `version`, `age_confirmed`, `agreed_at`, `withdrawn_at` |
| `practice_sessions` | `id`, `user_id`, `role`, `interview_type`, `mode`, `question_count`, `avg_speed_spm`, `total_filler_count`, `total_duration_sec`, `created_at` |
| `practice_records` | `id`, `session_id`, `user_id`, `question_order`, `question_id`, `answer_mode`, `speed_spm`, `filler_counts`(JSON), `filler_total`, `duration_sec`, `relevance`, `created_at` |

## 규칙

- 모든 테이블에 RLS를 켜고, 본인 행만 읽고 씁니다. 비로그인(anon)은 접근할 수 없습니다.
- 연습 기록은 `practice_sync` 동의가 유효할 때만 저장됩니다.
- `auth.users` 삭제(회원 탈퇴) 시 모든 테이블이 함께 삭제됩니다 (`on delete cascade`). 논리 삭제는 쓰지 않습니다.

## 저장하지 않는 것

- 음성 파일, 답변 텍스트, AI 피드백 문장, 압박면접 생성 질문, 실명, 프로필 사진, 생년월일

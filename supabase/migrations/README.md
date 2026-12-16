# supabase/migrations/

**DB 테이블과 보안 규칙을 만드는 SQL 파일**을 순서대로 두는 폴더입니다.
파일 이름 앞의 날짜·번호 순서대로 실행됩니다.

## 만들 테이블

| 테이블 | 컬럼 |
| --- | --- |
| `profiles` | `id`(Auth 사용자 id), `nickname`, `created_at` |
| `practice_records` | `id`, `user_id`, `question_id`, `speed_spm`, `filler_counts`(JSON), `duration_sec`, `created_at` |

## 포함할 내용

- 테이블 생성
- RLS 켜기, 본인 데이터만 읽고 쓰는 정책
- `auth.users` 삭제 시 함께 삭제 (`on delete cascade`)

## 저장하지 않는 것

- 음성 파일, 답변 텍스트, 실명, 프로필 사진

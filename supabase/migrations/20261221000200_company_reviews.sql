-- 면접 후기를 "회사별 실제 면접 후기"로 바꿉니다.
--   필수: 회사명, 지원 직무, 면접 시기(연·월)
--   선택: 면접 단계, 결과, 난이도(1~5), 받은 질문(최대 5개)
-- 기존 interview_type(인성/직무)은 면접 단계(interview_stage)로 대신합니다.
-- 화면의 벨리데이션 규칙은 lib/posts.ts와 같게 유지합니다.

-- 1) 회사명이 없는 기존 테스트 후기는 새 규칙에 맞지 않아 지웁니다. (2026-12-21 기준 테스트 글만 있음)
delete from public.posts where board = 'review';

-- 2) 인성/직무 구분 칸은 면접 단계로 대신하므로 지웁니다. (이 칸을 쓰던 제약 조건도 함께 지워짐)
alter table public.posts drop column if exists interview_type;
alter table public.posts drop constraint if exists posts_notice_has_no_interview_info;

-- 3) 직무에 '기타' 추가
alter table public.posts drop constraint if exists posts_interview_role_check;
alter table public.posts
  add constraint posts_interview_role_check
    check (interview_role in ('개발', 'PM', '디자인', '기타'));

-- 받은 질문 목록 확인: 최대 5개, 질문마다 1~200자
create or replace function public.valid_review_questions(questions text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(questions), 0) <= 5
     and not exists (
       select 1 from unnest(questions) as q
       where q is null or char_length(btrim(q)) not between 1 and 200
     );
$$;

-- 4) 회사별 후기 칸
alter table public.posts
  add column company_name      text check (company_name is null or char_length(btrim(company_name)) between 1 and 50),
  add column interview_month   date check (interview_month is null or (extract(day from interview_month) = 1 and interview_month >= date '2000-01-01')),
  add column interview_stage   text check (interview_stage in ('1차 면접', '2차 면접', '최종 면접', '기술 면접', '인성 면접', '임원 면접', '기타')),
  add column interview_result  text check (interview_result in ('합격', '불합격', '결과 대기')),
  add column difficulty        smallint check (difficulty between 1 and 5),
  add column questions         text[] not null default '{}' check (public.valid_review_questions(questions));

comment on column public.posts.company_name is '면접 본 회사 (면접 후기에서 필수)';
comment on column public.posts.interview_month is '면접 본 달. 1일로 저장 (글쓴이가 특정되지 않도록 날짜는 받지 않음)';
comment on column public.posts.questions is '받은 면접 질문 (최대 5개)';

-- 5) 게시판별 규칙: 후기는 회사·직무·시기 필수, 공지에는 후기 칸을 쓰지 않음
alter table public.posts
  add constraint posts_review_required_fields
    check (board <> 'review' or (company_name is not null and interview_role is not null and interview_month is not null)),
  add constraint posts_notice_has_no_review_fields
    check (
      board <> 'notice' or (
        company_name is null and interview_role is null and interview_month is null
        and interview_stage is null and interview_result is null and difficulty is null
        and cardinality(questions) = 0
      )
    );

create index posts_company_idx on public.posts (board, company_name);

-- 6) 새 칸을 앱에서 쓸 수 있게 권한 열기 (board, author 등은 그대로 막혀 있음)
grant insert (company_name, interview_month, interview_stage, interview_result, difficulty, questions)
  on public.posts to authenticated;
grant update (company_name, interview_month, interview_stage, interview_result, difficulty, questions)
  on public.posts to authenticated;

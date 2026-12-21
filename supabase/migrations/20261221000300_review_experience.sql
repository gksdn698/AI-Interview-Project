-- 면접 후기 간소화
-- - 면접 경험(긍정적 / 보통 / 부정적) 칸 추가
-- - 받은 질문(questions) 칸 삭제: 받은 질문은 후기 본문에 자유롭게 씁니다.
-- - 한 줄 요약 대신 제목을 "회사 + 면접 단계 + 후기"로 자동으로 만듭니다 (lib/posts.ts의 reviewTitle).
--   기존 후기의 제목도 같은 규칙으로 바꿉니다. 이때 '수정됨' 표시가 붙지 않도록 updated_at 트리거를 잠시 끕니다.

alter table public.posts drop constraint if exists posts_notice_has_no_review_fields;
alter table public.posts drop column if exists questions;
drop function if exists public.valid_review_questions(text[]);

alter table public.posts
  add column interview_experience text check (interview_experience in ('긍정적', '보통', '부정적'));

comment on column public.posts.interview_experience is '면접 경험 (면접 후기에서 선택)';

alter table public.posts
  add constraint posts_notice_has_no_review_fields
    check (
      board <> 'notice' or (
        company_name is null and interview_role is null and interview_month is null
        and interview_stage is null and interview_result is null and difficulty is null
        and interview_experience is null
      )
    );

grant insert (interview_experience) on public.posts to authenticated;
grant update (interview_experience) on public.posts to authenticated;

alter table public.posts disable trigger posts_set_updated_at;
update public.posts
set title = case
  when interview_stage is null or interview_stage = '기타' then btrim(company_name) || ' 면접 후기'
  else btrim(company_name) || ' ' || interview_stage || ' 후기'
end
where board = 'review';
alter table public.posts enable trigger posts_set_updated_at;

-- 확인: posts 칸 목록 (interview_experience가 있고 questions는 없어야 합니다)
select column_name, data_type from information_schema.columns
where table_schema = 'public' and table_name = 'posts' order by ordinal_position;

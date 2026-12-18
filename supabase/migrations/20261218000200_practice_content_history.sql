-- Optional, separate consent for storing question text, answer text and AI feedback.
-- Audio is never stored. Existing practice_sync consent remains metrics-only.

alter table public.consents
  drop constraint if exists consents_purpose_check,
  add constraint consents_purpose_check
    check (purpose in ('service', 'practice_sync', 'practice_content')),
  drop constraint if exists consents_version_check,
  add constraint consents_version_check
    check (version ~ '^[0-9]{4}-[0-9]{2}(-v[0-9]+)?$');

alter table public.practice_sessions
  add column ai_feedback_summary text
    check (ai_feedback_summary is null or char_length(ai_feedback_summary) <= 2000);

alter table public.practice_records
  add column question_text text
    check (question_text is null or char_length(question_text) between 1 and 500),
  add column answer_text text
    check (answer_text is null or char_length(answer_text) between 1 and 5000),
  add column feedback jsonb
    check (feedback is null or jsonb_typeof(feedback) = 'object'),
  add constraint practice_records_content_pair
    check (
      (question_text is null and answer_text is null)
      or (question_text is not null and answer_text is not null)
    ),
  add constraint practice_records_feedback_needs_content
    check (feedback is null or question_text is not null);

comment on column public.practice_sessions.ai_feedback_summary is
  '선택 동의한 사용자의 AI 면접 요약. 보유: 생성 후 1년 또는 동의 철회·탈퇴 시까지';
comment on column public.practice_records.question_text is
  '선택 동의한 사용자의 면접 질문 텍스트. 음성 파일은 저장하지 않음';
comment on column public.practice_records.answer_text is
  '선택 동의한 사용자의 답변 텍스트. 음성 파일은 저장하지 않음';
comment on column public.practice_records.feedback is
  '선택 동의한 사용자의 문항별 AI 피드백 JSON';

create or replace function public.has_practice_content_consent()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.consents c
    where c.user_id = auth.uid()
      and c.purpose = 'practice_content'
      and c.withdrawn_at is null
  );
$$;

revoke all on function public.has_practice_content_consent() from public, anon;
grant execute on function public.has_practice_content_consent() to authenticated;

drop policy if exists "sessions: 동의한 본인만 생성" on public.practice_sessions;
create policy "sessions: 동의한 본인만 생성"
  on public.practice_sessions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (select public.has_practice_sync_consent())
      or (select public.has_practice_content_consent())
    )
    and (
      (select public.has_practice_sync_consent())
      or (
        avg_speed_spm is null
        and total_filler_count is null
        and total_duration_sec is null
      )
    )
    and (
      (select public.has_practice_content_consent())
      or ai_feedback_summary is null
    )
  );

drop policy if exists "records: 동의한 본인만 생성" on public.practice_records;
create policy "records: 동의한 본인만 생성"
  on public.practice_records
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (select public.has_practice_sync_consent())
      or (select public.has_practice_content_consent())
    )
    and (
      (select public.has_practice_sync_consent())
      or (
        speed_spm is null
        and filler_counts is null
        and filler_total is null
        and duration_sec is null
        and relevance is null
      )
    )
    and (
      (question_text is null and answer_text is null and feedback is null)
      or (select public.has_practice_content_consent())
    )
  );

create policy "sessions: content-consented owner can update AI summary"
  on public.practice_sessions
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.has_practice_content_consent()))
  with check (user_id = (select auth.uid()) and (select public.has_practice_content_consent()));

create policy "records: content-consented owner can update feedback"
  on public.practice_records
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.has_practice_content_consent()))
  with check (user_id = (select auth.uid()) and (select public.has_practice_content_consent()));

grant update (ai_feedback_summary) on public.practice_sessions to authenticated;
grant update (question_text, answer_text, feedback) on public.practice_records to authenticated;

create or replace function public.withdraw_consent(p_purpose text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_purpose not in ('service', 'practice_sync', 'practice_content') then
    raise exception 'unknown purpose: %', p_purpose using errcode = '22023';
  end if;

  update public.consents
     set withdrawn_at = now()
   where user_id = uid
     and purpose = p_purpose
     and withdrawn_at is null;

  if p_purpose = 'practice_sync' then
    update public.practice_sessions
       set avg_speed_spm = null,
           total_filler_count = null,
           total_duration_sec = null
     where user_id = uid;

    update public.practice_records
       set speed_spm = null,
           filler_counts = null,
           filler_total = null,
           duration_sec = null,
           relevance = null
     where user_id = uid;

    delete from public.practice_sessions s
     where s.user_id = uid
       and s.ai_feedback_summary is null
       and not exists (
         select 1
           from public.practice_records r
          where r.session_id = s.id
            and (r.question_text is not null or r.answer_text is not null or r.feedback is not null)
       );
  elsif p_purpose = 'practice_content' then
    update public.practice_records
       set question_text = null,
           answer_text = null,
           feedback = null
     where user_id = uid;

    update public.practice_sessions
       set ai_feedback_summary = null
     where user_id = uid;

    if not public.has_practice_sync_consent() then
      delete from public.practice_sessions where user_id = uid;
    end if;
  end if;
end;
$$;

revoke all on function public.withdraw_consent(text) from public, anon;
grant execute on function public.withdraw_consent(text) to authenticated;

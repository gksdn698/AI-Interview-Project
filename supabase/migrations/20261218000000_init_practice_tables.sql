-- take2 (AI 면접 리허설) 초기 테이블
-- 테이블: profiles, consents, practice_sessions, practice_records
--
-- 저장하는 것: 닉네임, 동의 이력, 면접별·문항별 분석 수치
-- 저장하지 않는 것: 음성, 답변 텍스트, 피드백 문장, 압박면접 질문 문장, 실명, 프로필 사진, 생년월일
-- 이메일은 Supabase Auth(auth.users)가 관리하며 이 스키마에 복제하지 않습니다.
--
-- 삭제 규칙: auth.users 삭제(회원 탈퇴) 시 아래 4개 테이블의 행이 모두 함께 삭제됩니다 (on delete cascade).
-- 논리 삭제(deleted_at)는 쓰지 않고 실제로 지웁니다.

-- =====================================================================
-- 공통: updated_at 자동 갱신
-- =====================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- =====================================================================
-- 1. profiles: 회원 프로필 (auth.users와 1:1)
-- =====================================================================
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nickname    text not null
              check (char_length(btrim(nickname)) between 1 and 20),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table  public.profiles is '회원 프로필. 이메일은 auth.users에만 있음. 보유: 탈퇴 시까지';
comment on column public.profiles.nickname is '화면 표시용 닉네임 (실명 대신). 1~20자';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- =====================================================================
-- 2. consents: 개인정보 수집·이용 동의 이력 (auth.users와 1:N)
--    purpose
--      service       : 로그인과 닉네임 (가입 시 필수, 만 14세 이상 확인 포함)
--      practice_sync : 연습 기록(분석 수치) 서버 저장 (선택. 거부해도 localStorage로 사용 가능)
-- =====================================================================
create table public.consents (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  purpose        text not null check (purpose in ('service', 'practice_sync')),
  version        text not null check (version ~ '^[0-9]{4}-[0-9]{2}$'),  -- 개인정보 처리방침 버전, 예: 2026-12
  age_confirmed  boolean not null default false,                        -- 만 14세 이상 확인
  agreed_at      timestamptz not null default now(),
  withdrawn_at   timestamptz,                                           -- null이면 유효한 동의
  constraint consents_service_needs_age check (purpose <> 'service' or age_confirmed),
  constraint consents_withdrawn_after_agreed check (withdrawn_at is null or withdrawn_at >= agreed_at)
);

comment on table public.consents is '동의 이력. 철회해도 행을 남겨 이력을 보존. 보유: 탈퇴 시까지';

-- 같은 목적의 유효한 동의는 한 사람당 하나만
create unique index consents_one_active_per_purpose
  on public.consents (user_id, purpose)
  where withdrawn_at is null;

-- 현재 사용자가 연습 기록 저장에 동의했는지 (RLS 정책에서 사용)
create or replace function public.has_practice_sync_consent()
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
      and c.purpose = 'practice_sync'
      and c.withdrawn_at is null
  );
$$;

-- =====================================================================
-- 3. practice_sessions: 면접 1회 (auth.users와 1:N)
-- =====================================================================
create table public.practice_sessions (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid()
                      references auth.users (id) on delete cascade,
  role                text not null check (role in ('개발', 'PM', '디자인')),
  interview_type      text not null check (interview_type in ('인성', '직무')),
  mode                text not null default 'standard' check (mode in ('standard', 'pressure')),
  question_count      smallint not null check (question_count between 1 and 20),
  avg_speed_spm       integer check (avg_speed_spm between 0 and 1000),        -- 음성 답변이 없으면 null
  total_filler_count  integer check (total_filler_count >= 0),                 -- 음성 답변이 없으면 null
  total_duration_sec  numeric(6, 1) check (total_duration_sec >= 0),          -- 음성 답변 기준
  created_at          timestamptz not null default now(),
  -- practice_records의 복합 FK가 "같은 사용자의 세션"만 가리키도록
  constraint practice_sessions_id_user_unique unique (id, user_id)
);

comment on table public.practice_sessions is '면접 1회의 요약 수치. 답변 텍스트 없음. 보유: 생성 후 1년 또는 탈퇴·동의 철회 시까지';

create index practice_sessions_user_created_idx
  on public.practice_sessions (user_id, created_at desc);

-- =====================================================================
-- 4. practice_records: 문항별 분석 수치 (practice_sessions와 1:N)
-- =====================================================================
create table public.practice_records (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null,
  user_id         uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,
  question_order  smallint not null check (question_order between 1 and 20),
  question_id     text check (char_length(question_id) between 1 and 64),  -- 질문 은행 id. 압박면접(생성 질문)은 null
  answer_mode     text not null check (answer_mode in ('voice', 'text')),
  speed_spm       integer check (speed_spm between 0 and 1000),
  filler_counts   jsonb check (filler_counts is null or jsonb_typeof(filler_counts) = 'object'),
  filler_total    integer check (filler_total >= 0),
  duration_sec    numeric(6, 1) check (duration_sec >= 0),
  relevance       text check (relevance in ('높음', '보통', '낮음')),      -- LLM 피드백의 관련성 등급만 저장
  created_at      timestamptz not null default now(),
  -- 같은 사용자의 세션만 참조 (남의 세션에 기록을 붙일 수 없음)
  constraint practice_records_session_fk
    foreign key (session_id, user_id)
    references public.practice_sessions (id, user_id)
    on delete cascade,
  constraint practice_records_order_unique unique (session_id, question_order),
  -- 타이핑 답변은 말 습관 수치를 남기지 않음
  constraint practice_records_text_has_no_speech
    check (answer_mode = 'voice' or (speed_spm is null and filler_counts is null and filler_total is null))
);

comment on table public.practice_records is '문항별 분석 수치. 답변 텍스트·피드백 문장 없음. 보유: 세션과 같음';

create index practice_records_user_question_idx
  on public.practice_records (user_id, question_id, created_at desc);

-- =====================================================================
-- 권한 (GRANT): 비로그인(anon)은 어떤 테이블에도 접근 불가
-- =====================================================================
revoke all on public.profiles, public.consents, public.practice_sessions, public.practice_records from anon;
revoke all on public.profiles, public.consents, public.practice_sessions, public.practice_records from authenticated;

grant select, insert            on public.profiles to authenticated;
grant update (nickname)         on public.profiles to authenticated;   -- id, created_at은 바꿀 수 없음

grant select                    on public.consents to authenticated;
grant insert (purpose, version, age_confirmed) on public.consents to authenticated;  -- agreed_at, withdrawn_at은 서버가 정함

grant select, insert, delete    on public.practice_sessions to authenticated;
grant select, insert            on public.practice_records  to authenticated;      -- 삭제는 세션 단위로 (cascade)

revoke all on function public.has_practice_sync_consent() from public, anon;
grant execute on function public.has_practice_sync_consent() to authenticated;

-- =====================================================================
-- 행 수준 보안 (RLS): 본인 행만
-- =====================================================================
alter table public.profiles          enable row level security;
alter table public.consents          enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.practice_records  enable row level security;

-- profiles
create policy "profiles: 본인만 조회" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: 본인 id로만 생성" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: 본인만 수정" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- 삭제 정책 없음: 회원 탈퇴(delete_my_account)로만 삭제

-- consents (수정·삭제 정책 없음: 이력 조작 방지. 철회는 withdraw_consent 함수로만)
create policy "consents: 본인만 조회" on public.consents
  for select to authenticated using (user_id = (select auth.uid()));
create policy "consents: 본인 id로만 생성" on public.consents
  for insert to authenticated with check (user_id = (select auth.uid()));

-- practice_sessions (저장은 practice_sync 동의가 유효할 때만)
create policy "sessions: 본인만 조회" on public.practice_sessions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "sessions: 동의한 본인만 생성" on public.practice_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.has_practice_sync_consent()));
create policy "sessions: 본인만 삭제" on public.practice_sessions
  for delete to authenticated using (user_id = (select auth.uid()));

-- practice_records
create policy "records: 본인만 조회" on public.practice_records
  for select to authenticated using (user_id = (select auth.uid()));
create policy "records: 동의한 본인만 생성" on public.practice_records
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.has_practice_sync_consent()));

-- =====================================================================
-- 동의 철회: 철회 시각을 기록하고, 연습 기록 동의 철회면 기록을 바로 파기
-- =====================================================================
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
  if p_purpose not in ('service', 'practice_sync') then
    raise exception 'unknown purpose: %', p_purpose using errcode = '22023';
  end if;

  update public.consents
     set withdrawn_at = now()
   where user_id = uid
     and purpose = p_purpose
     and withdrawn_at is null;

  if p_purpose = 'practice_sync' then
    delete from public.practice_sessions where user_id = uid;  -- practice_records는 cascade
  end if;
  -- 'service' 철회는 서비스 이용 종료이므로 앱에서 delete_my_account()로 이어서 탈퇴 처리
end;
$$;

revoke all on function public.withdraw_consent(text) from public, anon;
grant execute on function public.withdraw_consent(text) to authenticated;

-- =====================================================================
-- 회원 탈퇴: auth.users 행을 지우면 4개 테이블이 모두 cascade로 삭제
-- =====================================================================
create or replace function public.delete_my_account()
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
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 서비스 로그 일별 집계 (take2)
-- service_logs(90일 보관)를 하루 한 줄의 숫자로 줄여 오래 보관합니다.
-- 개인을 식별할 수 있는 값은 없고 건수와 평균 시간만 있습니다.
--
-- 날짜 기준: 한국 시간(Asia/Seoul), 서버에 저장된 시각(created_at)
-- 실행: 매일 00:30 KST (UTC 15:30)에 지난 3일을 다시 집계해 덮어씁니다.
--       늦게 들어온 로그나 하루 이틀 실패한 작업도 다음 실행에서 메워집니다.
-- 필요: 20261224000000_service_logs.sql 을 먼저 실행

-- =====================================================================
-- 1. 일별 통계 테이블
-- =====================================================================
create table public.service_daily_stats (
  day                   date primary key,
  visits                integer not null default 0,  -- page_view 수 (페이지가 열린 횟수, 사람 수 아님)
  interview_starts      integer not null default 0,  -- interview_start
  interview_completes   integer not null default 0,  -- interview_complete
  ai_feedback_ok        integer not null default 0,  -- ai_feedback 성공 (info)
  ai_feedback_fail      integer not null default 0,  -- ai_feedback 실패 (warn, error)
  ai_follow_ups         integer not null default 0,  -- ai_follow_up 성공
  practice_saves        integer not null default 0,  -- practice_save 성공
  logins                integer not null default 0,  -- login_callback 성공
  warns                 integer not null default 0,  -- 전체 warn 수
  errors                integer not null default 0,  -- 전체 error 수
  avg_ai_feedback_ms    integer,                     -- AI 피드백 성공 건의 평균 처리 시간
  updated_at            timestamptz not null default now()
);

comment on table public.service_daily_stats is 'service_logs 일별 집계 (한국 시간 기준). 개인 식별값 없음';

alter table public.service_daily_stats enable row level security;
revoke all on table public.service_daily_stats from anon, authenticated;
grant select on table public.service_daily_stats to authenticated;

create policy "service_daily_stats: 관리자만 조회"
  on public.service_daily_stats
  for select
  to authenticated
  using (public.is_admin());
-- insert / update / delete 정책 없음 → 일반 사용자는 모두 거부. 아래 함수만 씁니다.

-- 날짜 범위로 로그를 자주 찾으므로 created_at 인덱스를 둡니다 (90일 삭제 작업도 빨라짐).
create index if not exists service_logs_created_at_idx on public.service_logs (created_at);

-- =====================================================================
-- 2. 집계 함수: 어제부터 p_days일 전까지 다시 계산해 덮어씀
--    로그가 처음 쌓인 날보다 이전 날짜는 만들지 않습니다.
--    로그가 0건인 날도 0으로 한 줄을 남겨 그래프에 빈칸이 생기지 않게 합니다.
-- =====================================================================
create or replace function public.refresh_service_daily_stats(p_days integer default 3)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_first date;
  v_rows  integer;
begin
  if p_days is null or p_days < 1 or p_days > 90 then
    raise exception 'p_days는 1~90 사이여야 합니다';
  end if;

  select (min(created_at) at time zone 'Asia/Seoul')::date into v_first from public.service_logs;
  if v_first is null then
    return 0;  -- 아직 로그가 없음
  end if;

  insert into public.service_daily_stats as s (
    day, visits, interview_starts, interview_completes, ai_feedback_ok, ai_feedback_fail,
    ai_follow_ups, practice_saves, logins, warns, errors, avg_ai_feedback_ms, updated_at
  )
  select
    d.day,
    count(l.id) filter (where l.event_name = 'page_view'),
    count(l.id) filter (where l.event_name = 'interview_start'),
    count(l.id) filter (where l.event_name = 'interview_complete'),
    count(l.id) filter (where l.event_name = 'ai_feedback' and l.level = 'info'),
    count(l.id) filter (where l.event_name = 'ai_feedback' and l.level in ('warn', 'error')),
    count(l.id) filter (where l.event_name = 'ai_follow_up' and l.level = 'info'),
    count(l.id) filter (where l.event_name = 'practice_save' and l.level = 'info'),
    count(l.id) filter (where l.event_name = 'login_callback' and l.level = 'info'),
    count(l.id) filter (where l.level = 'warn'),
    count(l.id) filter (where l.level = 'error'),
    round(avg(l.duration_ms) filter (where l.event_name = 'ai_feedback' and l.level = 'info'))::integer,
    now()
  from (
    select v_today - g as day
    from generate_series(1, p_days) as g
  ) as d
  left join public.service_logs as l
    on  l.created_at >= d.day::timestamp at time zone 'Asia/Seoul'
    and l.created_at <  (d.day + 1)::timestamp at time zone 'Asia/Seoul'
  where d.day >= v_first
  group by d.day
  on conflict (day) do update set
    visits              = excluded.visits,
    interview_starts    = excluded.interview_starts,
    interview_completes = excluded.interview_completes,
    ai_feedback_ok      = excluded.ai_feedback_ok,
    ai_feedback_fail    = excluded.ai_feedback_fail,
    ai_follow_ups       = excluded.ai_follow_ups,
    practice_saves      = excluded.practice_saves,
    logins              = excluded.logins,
    warns               = excluded.warns,
    errors              = excluded.errors,
    avg_ai_feedback_ms  = excluded.avg_ai_feedback_ms,
    updated_at          = excluded.updated_at;

  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;

revoke all on function public.refresh_service_daily_stats(integer) from public, anon, authenticated;

-- =====================================================================
-- 3. 매일 00:30 KST (UTC 15:30) 자동 실행
-- =====================================================================
select cron.schedule(
  'take2-daily-stats',
  '30 15 * * *',
  $$select public.refresh_service_daily_stats(3);$$
);

-- 처음 한 번: 이미 쌓인 로그가 있으면 최대 90일치를 채웁니다. (로그가 없으면 0)
select public.refresh_service_daily_stats(90);

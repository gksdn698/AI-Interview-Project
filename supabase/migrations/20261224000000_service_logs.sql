-- 서비스 로그 (운영 모니터링용)
-- 테이블: service_logs, service_log_rate_limits
--
-- 저장하는 것: 이벤트명, 로그 레벨, 페이지 경로, 처리 시간(ms), HTTP 상태 코드, 오류 코드, 발생 시간
-- 저장하지 않는 것: user_id, 이메일, 닉네임, IP 원문, 쿼리스트링, 답변·질문·게시글 원문,
--                  오류 메시지 원문, 비밀번호, API 키, 인증 토큰
--
-- 쓰기: Edge Function(log-event)만 service_role로 넣습니다. 브라우저는 이 테이블에 직접 접근하지 못합니다.
-- 읽기: 관리자(public.is_admin())만 조회. 수정·삭제 정책은 없습니다(=모두 거부).
-- 보유: 90일 뒤 자동 삭제 (pg_cron).

-- =====================================================================
-- 1. service_logs
-- =====================================================================
create table public.service_logs (
  id           bigint generated always as identity primary key,
  event_name   text not null check (event_name ~ '^[a-z][a-z0-9_]{1,39}$'),
  level        text not null check (level in ('info', 'warn', 'error')),
  page         text not null check (page ~ '^/[A-Za-z0-9/_-]{0,119}$'),
  duration_ms  integer check (duration_ms between 0 and 600000),
  status_code  smallint check (status_code between 0 and 599),
  error_code   text check (error_code ~ '^[A-Za-z0-9_]{1,40}$'),
  occurred_at  timestamptz not null,               -- 브라우저에서 일이 일어난 시각 (서버가 ±10분 밖이면 서버 시각으로 바꿈)
  created_at   timestamptz not null default now()  -- 서버에 저장된 시각
);

comment on table  public.service_logs is '서비스 이용·오류 로그. 개인을 식별할 수 있는 값과 입력 원문은 저장하지 않음. 보유: 90일';
comment on column public.service_logs.page is '경로만 (쿼리스트링·해시 제외)';
comment on column public.service_logs.error_code is '정해진 오류 코드나 오류 종류 이름(TypeError 등). 오류 메시지 원문은 저장하지 않음';

create index service_logs_occurred_at_idx on public.service_logs (occurred_at desc);
create index service_logs_event_idx on public.service_logs (event_name, occurred_at desc);

alter table public.service_logs enable row level security;

-- 일반 사용자(anon, authenticated)는 아무 권한도 없습니다. 관리자 조회만 정책으로 엽니다.
revoke all on table public.service_logs from anon, authenticated;
grant select on table public.service_logs to authenticated;

create policy "service_logs: 관리자만 조회"
  on public.service_logs
  for select
  to authenticated
  using (public.is_admin());
-- insert / update / delete 정책 없음 → anon·authenticated는 모두 거부.
-- service_role(Edge Function)은 RLS를 우회하므로 insert만 씁니다.

-- =====================================================================
-- 2. service_log_rate_limits: 요청 빈도 제한 카운터
--    bucket = 'ip:' || sha256(IP + 비밀 salt) 앞부분, 또는 'global'
--    IP 원문은 저장하지 않습니다.
-- =====================================================================
create table public.service_log_rate_limits (
  bucket        text not null check (char_length(bucket) between 1 and 80),
  window_start  timestamptz not null,
  hits          integer not null default 0,
  primary key (bucket, window_start)
);

comment on table public.service_log_rate_limits is '로그 요청 빈도 제한 카운터. IP는 salt를 넣은 해시만. 보유: 1일';

alter table public.service_log_rate_limits enable row level security;
revoke all on table public.service_log_rate_limits from anon, authenticated;

-- 한 번 부를 때마다 카운트를 올리고, 한도 안이면 true.
--   p_bucket       : IP 해시 버킷
--   p_per_minute   : 버킷당 1분 한도
--   p_global_daily : 전체 하루 한도 (남용으로 DB가 가득 차는 것 방지)
create or replace function public.hit_service_log_rate_limit(
  p_bucket text,
  p_per_minute integer,
  p_global_daily integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_minute timestamptz := date_trunc('minute', now());
  v_day    timestamptz := date_trunc('day', now());
  v_hits   integer;
  v_total  integer;
begin
  insert into public.service_log_rate_limits as r (bucket, window_start, hits)
  values (p_bucket, v_minute, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;

  if v_hits > p_per_minute then
    return false;
  end if;

  insert into public.service_log_rate_limits as r (bucket, window_start, hits)
  values ('global', v_day, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning hits into v_total;

  return v_total <= p_global_daily;
end;
$$;

revoke all on function public.hit_service_log_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_service_log_rate_limit(text, integer, integer) to service_role;

-- =====================================================================
-- 3. 보유기간: 로그 90일, 빈도 카운터 1일 (매일 새벽 4시 10분 KST = UTC 19:10)
--    pg_cron은 20261218000100_retention_job.sql에서 이미 켰습니다.
-- =====================================================================
create or replace function public.purge_old_service_logs()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from public.service_logs where created_at < now() - interval '90 days';
  get diagnostics removed = row_count;
  delete from public.service_log_rate_limits where window_start < now() - interval '1 day';
  return removed;
end;
$$;

revoke all on function public.purge_old_service_logs() from public, anon, authenticated;

select cron.schedule(
  'purge-old-service-logs',
  '10 19 * * *',
  $$select public.purge_old_service_logs();$$
);

-- 보유기간: 연습 기록(면접 세션과 문항별 수치)은 생성 후 1년이 지나면 파기합니다.
-- 매일 새벽 4시(한국 시간, UTC 19:00)에 실행합니다.
--
-- 필요한 것: Supabase 대시보드 > Database > Extensions 에서 pg_cron 켜기
-- (아래 create extension이 권한 문제로 실패하면 대시보드에서 켠 뒤 이 파일을 다시 실행)

create extension if not exists pg_cron;

create or replace function public.purge_expired_practice()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from public.practice_sessions
   where created_at < now() - interval '1 year';   -- practice_records는 cascade
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.purge_expired_practice() from public, anon, authenticated;

select cron.schedule(
  'purge-expired-practice',
  '0 19 * * *',
  $$select public.purge_expired_practice();$$
);

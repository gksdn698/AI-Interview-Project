-- 관리자 활동 기록 (개인정보의 안전성 확보조치: 접근 권한 부여·말소 이력, 개인정보처리시스템 접속기록)
--
-- 자동으로 남기는 것
--   admin_grant / admin_revoke : 관리자 지정·해제 (SQL Editor에서 한 일과 회원 탈퇴로 인한 해제 포함)
--   post_update / post_delete  : 관리자가 다른 회원의 글을 고치거나 지운 일
-- 글 제목·내용은 남기지 않고, 누가(actor) 언제 무엇을(대상 글·회원 id) 했는지만 남깁니다.
--
-- 앱(anon, authenticated)은 읽지도 쓰지도 못합니다. 관리자도 자기 기록을 지울 수 없고, SQL Editor에서만 봅니다:
--   select * from public.admin_audit_log order by created_at desc;
--
-- 보유 기간: 1년. 매일 새벽 4시 10분(한국 시간)에 1년이 지난 기록을 지웁니다.
-- 회원이 탈퇴해도 기록은 보유 기간 동안 남습니다(외래 키를 걸지 않음).

create table public.admin_audit_log (
  id              bigint generated always as identity primary key,
  action          text not null check (action in ('admin_grant', 'admin_revoke', 'post_update', 'post_delete')),
  actor_id        uuid,         -- 한 사람(auth.uid()). SQL Editor에서 한 일이면 null
  via             text not null default session_user,  -- 'authenticator' = 앱, 'postgres' = SQL Editor
  target_user_id  uuid,         -- 관리자로 지정·해제된 회원, 또는 글쓴이
  post_id         uuid,
  board           text,
  created_at      timestamptz not null default now()
);

comment on table public.admin_audit_log is '관리자 지정·해제와 관리자의 타인 글 수정·삭제 기록. SQL Editor에서만 조회. 보유 1년';

create index admin_audit_log_created_idx on public.admin_audit_log (created_at);

revoke all on public.admin_audit_log from anon, authenticated;
alter table public.admin_audit_log enable row level security;

-- 관리자 지정·해제 기록
create or replace function public.log_admin_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit_log (action, actor_id, target_user_id)
  values (
    case when tg_op = 'INSERT' then 'admin_grant' else 'admin_revoke' end,
    auth.uid(),
    case when tg_op = 'INSERT' then new.user_id else old.user_id end
  );
  return null;
end;
$$;

revoke all on function public.log_admin_change() from public, anon, authenticated;

create trigger admins_audit
  after insert or delete on public.admins
  for each row execute function public.log_admin_change();

-- 관리자가 다른 회원의 글을 고치거나 지운 기록 (본인 글, 닉네임 자동 반영, 탈퇴로 인한 삭제는 남기지 않음)
create or replace function public.log_admin_post_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and auth.uid() <> old.author_id and public.is_admin() then
    insert into public.admin_audit_log (action, actor_id, target_user_id, post_id, board)
    values (
      case when tg_op = 'UPDATE' then 'post_update' else 'post_delete' end,
      auth.uid(),
      old.author_id,
      old.id,
      old.board
    );
  end if;
  return null;
end;
$$;

revoke all on function public.log_admin_post_change() from public, anon, authenticated;

create trigger posts_admin_audit
  after update or delete on public.posts
  for each row execute function public.log_admin_post_change();

-- 이 파일을 실행하기 전에 지정된 관리자도 기록에 남깁니다 (지정 시각은 admins.created_at).
insert into public.admin_audit_log (action, actor_id, via, target_user_id, created_at)
select 'admin_grant', null, 'before-audit-log', user_id, created_at
from public.admins;

-- 보유 기간 1년
create or replace function public.purge_expired_admin_audit_log()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  delete from public.admin_audit_log
   where created_at < now() - interval '1 year';
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.purge_expired_admin_audit_log() from public, anon, authenticated;

select cron.schedule(
  'purge-expired-admin-audit-log',
  '10 19 * * *',
  $$select public.purge_expired_admin_audit_log();$$
);

-- 확인: 기존 관리자 지정 기록 1줄이 보여야 합니다.
select action, via, created_at from public.admin_audit_log order by created_at;

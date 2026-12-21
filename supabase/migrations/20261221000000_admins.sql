-- 관리자 계정
-- 공지사항 작성, FAQ 관리처럼 관리자만 할 수 있는 일을 RLS 정책에서 public.is_admin()으로 확인합니다.
--
-- 관리자 지정·해제는 앱에서 할 수 없고, Supabase 대시보드 SQL Editor에서만 합니다:
--   insert into public.admins (user_id, note)
--   select id, '프로젝트 관리자' from auth.users where email = '관리자 구글 이메일';
--
--   delete from public.admins
--   where user_id = (select id from auth.users where email = '관리자 구글 이메일');
--
-- 탈퇴(auth.users 삭제) 시 관리자 행도 함께 삭제됩니다.

create table public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  note        text check (note is null or char_length(note) <= 100),  -- 누가 왜 관리자인지 메모
  created_at  timestamptz not null default now()
);

comment on table public.admins is '관리자 계정 목록. SQL Editor에서만 추가·삭제. 보유: 관리자 해제 또는 탈퇴 시까지';

-- 앱(anon, authenticated)은 이 테이블을 직접 읽거나 쓸 수 없습니다.
-- RLS를 켜고 정책을 하나도 만들지 않아, 권한이 실수로 열려도 행에 접근할 수 없게 이중으로 막습니다.
revoke all on public.admins from anon, authenticated;
alter table public.admins enable row level security;

-- 현재 로그인한 사용자가 관리자인지. RLS 정책과 앱 화면(관리자 메뉴 표시)에서 씁니다.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins a
    where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

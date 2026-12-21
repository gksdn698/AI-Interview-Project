-- 커뮤니티 게시판: 공지사항(notice), 면접 후기(review)
-- 테이블: posts (글 하나가 한 행)
--
-- 권한
--   읽기          : 누구나 (비로그인 포함)
--   공지사항 쓰기 : 관리자만 (public.is_admin())
--   면접 후기 쓰기: 가입을 마친 회원 (닉네임 + 서비스 동의, public.is_member())
--   수정·삭제     : 글쓴이 본인 또는 관리자
--   상단 고정     : 관리자만
--
-- 작성자 닉네임(author_nickname)은 앱이 보내지 않고 DB가 profiles에서 채웁니다.
-- profiles는 본인만 읽을 수 있어서, 다른 사람 글의 닉네임을 보여 주려면 글에 함께 저장해야 합니다.
-- 닉네임을 바꾸면 그 사람의 글에도 자동으로 반영됩니다.
--
-- 삭제 규칙: 회원 탈퇴(auth.users 삭제) 시 그 사람의 글도 함께 삭제됩니다 (on delete cascade).
-- 화면의 벨리데이션 규칙은 lib/posts.ts와 같게 유지합니다.

-- =====================================================================
-- 가입을 마친 회원인지 (닉네임이 있고 서비스 동의가 유효)
-- =====================================================================
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
  )
  and exists (
    select 1
    from public.consents c
    where c.user_id = auth.uid()
      and c.purpose = 'service'
      and c.withdrawn_at is null
  );
$$;

revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- =====================================================================
-- posts
-- =====================================================================
create table public.posts (
  id               uuid primary key default gen_random_uuid(),
  board            text not null check (board in ('notice', 'review')),
  author_id        uuid not null default auth.uid()
                   references auth.users (id) on delete cascade,
  author_nickname  text not null,                                       -- 트리거가 채움
  title            text not null
                   check (char_length(btrim(title)) between 1 and 100),
  body             text not null
                   check (char_length(btrim(body)) between 1 and 5000),
  interview_role   text check (interview_role in ('개발', 'PM', '디자인')),  -- 면접 후기에서만, 선택
  interview_type   text check (interview_type in ('인성', '직무')),         -- 면접 후기에서만, 선택
  is_pinned        boolean not null default false,                      -- 관리자만 켤 수 있음
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint posts_notice_has_no_interview_info
    check (board = 'review' or (interview_role is null and interview_type is null)),
  -- 상단 고정은 공지사항에만 (후기를 고정하면 글쓴이가 자기 글을 수정할 수 없게 되므로)
  constraint posts_only_notice_pinned
    check (board = 'notice' or is_pinned = false)
);

comment on table  public.posts is '커뮤니티 글 (공지사항, 면접 후기). 공개 게시물. 보유: 글쓴이가 지우거나 탈퇴할 때까지';
comment on column public.posts.author_nickname is '글을 쓸 때의 닉네임. 닉네임을 바꾸면 트리거가 함께 바꿈';

create index posts_board_list_idx
  on public.posts (board, is_pinned desc, created_at desc);
create index posts_author_idx
  on public.posts (author_id);

-- 글쓴이 닉네임 채우기 (앱이 보낸 값은 쓰지 않음)
create or replace function public.set_post_author_nickname()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_nickname text;
begin
  select p.nickname into current_nickname
    from public.profiles p
   where p.id = new.author_id;
  if current_nickname is null then
    raise exception '닉네임을 정한 뒤 글을 쓸 수 있어요.' using errcode = '42501';
  end if;
  new.author_nickname := current_nickname;
  return new;
end;
$$;

create trigger posts_set_author_nickname
  before insert on public.posts
  for each row execute function public.set_post_author_nickname();

create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- 닉네임을 바꾸면 그 사람의 글에도 반영
create or replace function public.sync_post_author_nickname()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.posts
     set author_nickname = new.nickname
   where author_id = new.id;
  return new;
end;
$$;

create trigger profiles_sync_post_author_nickname
  after update of nickname on public.profiles
  for each row
  when (old.nickname is distinct from new.nickname)
  execute function public.sync_post_author_nickname();

-- =====================================================================
-- 권한 (GRANT): 앱이 바꿀 수 있는 컬럼만 열어 둡니다
--   author_id, author_nickname, created_at, updated_at은 앱에서 바꿀 수 없음
--   board는 쓸 때만 정하고, 나중에 다른 게시판으로 옮길 수 없음
-- =====================================================================
revoke all on public.posts from anon, authenticated;

grant select on public.posts to anon, authenticated;
grant insert (board, title, body, interview_role, interview_type, is_pinned) on public.posts to authenticated;
grant update (title, body, interview_role, interview_type, is_pinned) on public.posts to authenticated;
grant delete on public.posts to authenticated;

-- =====================================================================
-- 행 수준 보안 (RLS)
-- =====================================================================
alter table public.posts enable row level security;

create policy "posts: 누구나 읽기" on public.posts
  for select to anon, authenticated
  using (true);

create policy "posts: 회원은 후기, 관리자는 공지 쓰기" on public.posts
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select public.is_member())
    and (board = 'review' or (select public.is_admin()))
    and (is_pinned = false or (select public.is_admin()))
  );

create policy "posts: 본인 또는 관리자만 수정" on public.posts
  for update to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()))
  with check (
    (author_id = (select auth.uid()) or (select public.is_admin()))
    and (is_pinned = false or (select public.is_admin()))
  );

create policy "posts: 본인 또는 관리자만 삭제" on public.posts
  for delete to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()));

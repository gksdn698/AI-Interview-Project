-- 자주 묻는 질문(FAQ)
-- /faq 화면과 FAQ 챗봇이 이 표만 근거로 답합니다. 개인정보는 담지 않습니다.
-- 읽기: 누구나 공개된 FAQ만 (관리자는 숨긴 FAQ도). 쓰기·수정·삭제: 관리자만.
-- 규칙은 lib/faq.ts와 같게 유지합니다.

create table public.faqs (
  id            uuid primary key default gen_random_uuid(),
  category      text not null check (category in ('이용 방법', '면접 연습', 'AI 피드백', '계정·개인정보', '커뮤니티')),
  question      text not null check (char_length(btrim(question)) between 1 and 200),
  answer        text not null check (char_length(btrim(answer)) between 1 and 2000),
  sort_order    integer not null default 0 check (sort_order between 0 and 9999),
  is_published  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.faqs is '자주 묻는 질문. 관리자만 관리. FAQ 챗봇의 유일한 답변 근거';

create index faqs_order_idx on public.faqs (category, sort_order);

create trigger faqs_set_updated_at
  before update on public.faqs
  for each row execute function public.set_updated_at();

revoke all on public.faqs from anon, authenticated;
grant select on public.faqs to anon, authenticated;
grant insert (category, question, answer, sort_order, is_published) on public.faqs to authenticated;
grant update (category, question, answer, sort_order, is_published) on public.faqs to authenticated;
grant delete on public.faqs to authenticated;

alter table public.faqs enable row level security;

-- is_admin()은 로그인한 사람만 부를 수 있어서, 비로그인 정책에는 넣지 않습니다.
create policy "faqs: 비로그인은 공개 FAQ만 읽기" on public.faqs
  for select to anon
  using (is_published);
create policy "faqs: 회원은 공개 FAQ, 관리자는 전부 읽기" on public.faqs
  for select to authenticated
  using (is_published or (select public.is_admin()));
create policy "faqs: 관리자만 추가" on public.faqs
  for insert to authenticated
  with check ((select public.is_admin()));
create policy "faqs: 관리자만 수정" on public.faqs
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "faqs: 관리자만 삭제" on public.faqs
  for delete to authenticated
  using ((select public.is_admin()));

-- 처음 넣어 두는 FAQ (관리자가 /faq 화면에서 고칠 수 있습니다)
insert into public.faqs (category, question, answer, sort_order) values
('이용 방법', '로그인하지 않아도 쓸 수 있나요?',
 '네. 면접 연습, 말버릇 리포트, AI 피드백은 로그인 없이 모두 쓸 수 있어요. 구글로 가입하면 연습 기록이 저장돼서 여러 기기에서 이어 볼 수 있어요.', 10),
('이용 방법', '어떤 브라우저에서 쓰는 게 좋나요?',
 '음성 답변은 크롬이나 사파리에서 잘 동작해요. 브라우저가 음성 인식을 지원하지 않으면 타이핑으로 답변할 수 있어요. 면접 전에 [마이크 점검] 화면에서 미리 확인해 보세요.', 20),
('면접 연습', '어떤 면접을 연습할 수 있나요?',
 '지원 직무(개발, PM, 디자인)와 면접 유형(인성 면접, 직무 면접)을 고른 뒤 일반 면접이나 압박 면접으로 연습할 수 있어요. 압박 면접은 세 명의 면접관이 돌아가며 질문하는 3대1 방식이에요.', 10),
('면접 연습', '음성 답변이 글자로 안 바뀌어요.',
 '브라우저 주소창 옆에서 마이크 권한을 허용했는지 확인해 주세요. [마이크 점검] 화면에서 말해 보고 글자가 나오는지 볼 수 있어요. 계속 안 되면 타이핑으로 답변해 주세요.', 20),
('면접 연습', '타이핑으로 답하면 말버릇이 집계되지 않아요.',
 '말버릇과 추임새는 실제로 말할 때 나오는 습관이라 음성 답변에서만 집계해요. 타이핑 답변도 AI 피드백은 받을 수 있어요.', 30),
('AI 피드백', 'AI 피드백이 나오지 않아요.',
 'AI 서버가 혼잡하면 잠시 피드백을 쓸 수 없어요. 결과 화면의 [다시 분석하기] 버튼을 눌러 주세요. 그동안에도 말 속도와 말버릇 리포트는 그대로 볼 수 있어요.', 10),
('AI 피드백', '내 답변은 어디로 보내지나요?',
 'AI 피드백을 요청하면 질문과 답변 텍스트가 Google Gemini API(국외)로 전송돼요. 음성은 보내지 않아요. 답변과 피드백은 마이페이지에서 따로 동의한 경우에만 저장돼요. 답변에 실명이나 연락처는 쓰지 마세요.', 20),
('계정·개인정보', '연습 기록은 얼마나 보관되나요?',
 '저장에 동의한 연습 기록은 1년이 지나면 자동으로 지워져요. 마이페이지에서 동의를 끄면 그 즉시 지워져요.', 10),
('계정·개인정보', '개인정보 관련 문의는 어디로 하나요?',
 '개인정보 처리방침 9항에 있는 개인정보 보호책임자 이메일로 보내 주세요.', 20),
('커뮤니티', '면접 후기는 누가 쓸 수 있나요?',
 '가입을 마친 회원이면 누구나 쓸 수 있어요. 공지사항은 관리자만 써요. 글과 닉네임은 로그인하지 않은 사람도 볼 수 있어요.', 10),
('커뮤니티', '면접 후기에 쓰면 안 되는 내용이 있나요?',
 '면접관이나 다른 지원자의 실명과 연락처, 회사 기밀이나 비공개로 해 달라고 안내받은 내용은 쓰지 마세요. 비방이나 사실이 아닌 내용은 관리자가 지울 수 있어요.', 20);

-- 확인: 11줄
select category, question from public.faqs order by category, sort_order;

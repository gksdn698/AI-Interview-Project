# AI 면접 리허설

> 프로젝트 이름: take2
> 배포 주소: https://ai-interview-project-delta.vercel.app
> 상태: 개발 마무리 (2026-12-24)

가입 없이 바로 쓰는, 한국어 말 습관까지 분석해 주는 음성 면접 연습 웹사이트입니다.
구글 계정으로 가입하면 연습 기록을 저장하고, 면접 후기 커뮤니티에 참여할 수 있습니다.

## 프로젝트 소개

| 항목 | 내용 |
| --- | --- |
| 대상 | 취업 준비생, 부트캠프 수료생, 이직 준비자 |
| 형태 | 1인 개인 프로젝트 |
| 개발 기간 | 15일 |
| 개발 방식 | 바이브코딩 (사용 도구: Claude Code) |

## 핵심 기능

1. **AI 면접 연습**: 직무(개발/PM/디자인)와 유형(인성/직무)을 골라 일반 면접이나 압박 면접(3대1)을 연습하고, 음성이나 타이핑으로 답변
2. **말버릇 분석**: 말 속도, 추임새, 말버릇 횟수를 집계해 리포트로 제공
3. **AI 피드백**: Gemini가 답변마다 적합도, 강점, 보완점, 고쳐 쓴 예시 답변을 제공
4. **연습 기록**: 구글로 가입하면 기록을 저장하고 마이페이지에서 추이 확인 (1년 뒤 자동 삭제)
5. **커뮤니티**: 공지사항, 회사별 면접 후기
6. **FAQ 챗봇**: 버튼으로 고르는 자주 묻는 질문
7. **관리자**: 공지와 FAQ 관리, 게시글 관리 (관리자 활동 기록 보관)
8. **개인정보 보호**: 항목별 동의, 본인 데이터만 접근 가능, 회원 탈퇴 시 모든 기록 즉시 삭제
9. **서비스 로그**: 페이지 접속, 주요 기능 실행, 기록 저장, API·프로그램 오류를 개인정보 없이 수집

## 차별점

1. **한국어 말버릇 분석**: 해외 서비스들은 영어 군말(um, uh, like) 위주입니다. 이 프로젝트는 "그니까, 약간, 뭐랄까, 사실" 같은 한국어 말버릇을 잡아냅니다.
2. **개인정보를 최소로 받는 설계**: 자소서·이력서 업로드 없음, 음성 파일 저장 없음. 가입은 선택이며, 분석 수치 저장과 답변 내용 저장은 각각 따로 동의받습니다.
3. **무료로 바로 시작**: 로그인하지 않아도 면접 연습, 말버릇 분석, AI 피드백을 모두 쓸 수 있습니다.

## 구현한 기능

### 면접 연습

| 기능 | 설명 |
| --- | --- |
| 질문 출제 | 직무와 면접 유형을 고르면 질문 은행(`data/questions.json`)에서 질문을 냄 |
| 자막과 음성 | 질문을 자막으로 표시하고, 미리 만든 AI 음성 파일로 읽어 줌. 파일이 없는 질문(AI 꼬리질문 등)은 브라우저 speechSynthesis 사용 |
| 버튼식 음성 답변 | "답변 시작"/"답변 끝" 버튼으로 녹음 구간을 정하고 Web Speech API로 받아 적음 |
| 텍스트 답변 | 마이크를 쓸 수 없으면 타이핑으로 답변 (이때는 말 속도를 계산하지 않음) |
| 압박 면접 | 실무 면접관·팀 리드·인사 담당자 3명이 앱에 준비된 질문을 나눠 묻는 3대1 면접 |
| AI 꼬리질문 | 답변 뒤 "AI 꼬리질문 받기"를 누르면 그 질문과 답변만 Gemini로 보내, 답변을 파고드는 질문 1개를 바로 다음에 끼워 넣음 (질문마다 1번, 답변 10자 이상) |
| 마이크 점검 | `/speech-test`에서 한국어 인식과 기기 내 처리(`processLocally`) 지원 여부 확인 |

### 분석과 피드백

| 기능 | 설명 |
| --- | --- |
| 말 습관 분석 | 음절 수와 녹음 시간으로 말 속도(분당 음절 수) 계산, 한국어 말버릇 후보 집계 |
| AI 피드백 | 요청할 때만 질문·답변 텍스트를 서버를 거쳐 Gemini로 보내 적합도, 강점, 보완점, 예시 답변 생성 |
| AI 코치 (면접 코치 Agent) | 결과 리포트에서 "AI 코치 실행"을 누르면 말 습관 분석 → AI 피드백 → 재연습 질문 → 지난 연습 비교 중 필요한 도구를 골라 실행하고, 우선 보완할 답변 1개와 다음 행동을 제안. 판단 3회·도구 5회·60초 제한, 지난 연습 비교는 분석 수치 저장에 동의한 회원만 |
| 결과 리포트 | 질문별 답변, 말 속도, 말버릇, AI 피드백을 한 화면에 정리 |

### 회원

| 기능 | 설명 |
| --- | --- |
| 구글 로그인 | Supabase Auth. 가입 시 닉네임 입력과 필수 동의 (`/signup`, `/onboarding`) |
| 항목별 동의 | 서비스 이용(필수), 분석 수치 저장(선택), 질문·답변·AI 피드백 저장(선택). 마이페이지에서 언제든 철회 |
| 연습 기록 | 동의한 항목만 DB에 저장하고 마이페이지에서 추이 확인. 1년이 지나면 자동 삭제 |
| 회원 탈퇴 | 마이페이지에서 "탈퇴"를 입력하면 계정과 모든 기록을 즉시 삭제 |

### 커뮤니티와 안내

| 기능 | 설명 |
| --- | --- |
| 공지사항 | 관리자만 작성 |
| 면접 후기 | 회사, 면접 단계, 난이도(1~5 중 하나), 면접 경험(긍정적/보통/부정적), 후기 본문. 제목은 "카카오 1차 면접 후기"처럼 자동 생성 |
| FAQ 페이지 | `/faq`. 카테고리별 아코디언과 검색 |
| FAQ 챗봇 | 오른쪽 아래 "궁금한 점" 버튼. 카테고리 → 질문을 눌러 정해진 답변을 보여 줌 (AI 호출 없음) |
| 공통 헤더 | PC는 마우스를 올리면 전체 하위 메뉴가 펼쳐지는 메가 메뉴, 모바일은 ☰ 버튼이나 왼쪽→오른쪽 스와이프로 여는 왼쪽 메뉴. 오른쪽에 휴대폰 아이콘(QR 버튼)과 마이페이지로 가는 닉네임 |
| QR 코드로 휴대폰 이동 | 헤더의 휴대폰 아이콘을 누르면 지금 보고 있는 페이지의 QR 코드를 띄워, PC에서 보던 화면을 휴대폰으로 바로 열 수 있음 |
| 카카오톡 공유하기 | PC 헤더와 모바일 메뉴에서는 서비스 소개를, 커뮤니티 글 아래에서는 글 제목과 링크를 공유. 면접 답변과 리포트는 공유하지 않음 |

### 안정성

| 기능 | 설명 |
| --- | --- |
| 오프라인 안내 | 인터넷이 끊기면 모든 화면 아래쪽에 안내를 띄우고, 연결되면 저절로 사라짐 |
| 오류 문구 정리 | 네트워크 끊김, 시간 초과, AI 사용량 초과·혼잡을 구분해 한국어로 안내. 라이브러리의 영어 오류 원문은 보여 주지 않음 (`lib/user-error.ts`) |
| 중복 클릭 방지 | 면접 시작, 다음 질문, AI 요청 버튼을 연달아 눌러도 한 번만 처리 |
| 긴 답변 제한 | 답변당 5,000자, AI 분석 요청 전체 20,000자 |

### 관리자

| 기능 | 설명 |
| --- | --- |
| 관리자 지정 | Supabase SQL Editor에서 `admins` 테이블에 직접 추가·삭제 (화면에서는 불가) |
| 게시글 관리 | 공지 작성, 다른 사람 글 수정·삭제 |
| FAQ 관리 | `/faq`에서 FAQ 추가, 수정, 숨기기, 삭제 |
| 활동 기록 | 관리자 지정·해제와 다른 사람 글 수정·삭제를 `admin_audit_log`에 자동 기록, 1년 뒤 자동 삭제 |
| 서비스 통계 | `/admin/stats` (마이페이지의 "서비스 통계" 버튼). 오늘 실시간 숫자, 최근 7·30·90일 요약(면접 완료율, AI 피드백 성공률·평균 시간, 오류), 일별 접속·면접·오류 그래프와 표, 최근 오류·경고 20건 |

### 서비스 로그

| 항목 | 내용 |
| --- | --- |
| 수집 이벤트 | 페이지 접속(`page_view`), 면접 시작·완료, 로그인, AI 꼬리질문·AI 피드백 성공/실패, 연습 기록·게시글 저장, 데이터 불러오기 실패, 처리되지 않은 JS 오류 |
| 기록 항목 | 이벤트명, 로그 레벨(info/warn/error), 페이지 경로, 처리 시간(ms), HTTP 상태 코드, 오류 코드, 발생 시간 |
| 저장하지 않는 것 | user_id·이메일·닉네임, IP 원문, 쿼리스트링, 답변·질문·게시글 원문, 오류 메시지 원문, 비밀번호·키·토큰 |
| 흐름 | 브라우저 `sendLog()`(`lib/logger.ts`) → Supabase Edge Function `log-event` → `service_logs` 테이블. 브라우저는 테이블에 직접 쓰지 못함 |
| 남용 방지 | 이벤트·레벨 허용 목록, 필드 형식 검증, 허용 출처(Origin) 확인, 요청 2KB 제한, IP 해시당 1분 60건·전체 하루 20,000건 제한, 브라우저에서도 1분 30건으로 제한 |
| 권한 | RLS 적용. 일반 사용자는 조회·수정·삭제 불가, 관리자만 조회 |
| 장애 격리 | 로그 전송은 기다리지 않고 실패해도 무시하므로 서비스 기능에 영향 없음 |
| 보유 기간 | 로그 90일, 빈도 제한 카운터 1일 (pg_cron 자동 삭제) |

비회원도 로그를 남겨야 해서 Supabase 익명 인증도 검토했지만 쓰지 않았습니다. 익명 세션이 생기면 기존 로그인 화면이 비회원을 로그인한 사용자로 처리하고, 방문자마다 계정이 쌓이기 때문입니다. 로그에 사용자 식별값을 저장하지 않으므로 인증 대신 위의 남용 방지 장치를 씁니다.

### 만들지 않은 기능

프로젝트를 여기서 마무리하며 아래 기능은 만들지 않았습니다.

- 채용공고를 붙여 넣으면 그 회사에 맞춘 면접 질문 생성
- 데모 모드 (마이크 없이 샘플 면접 재생)
- 음량 기반 멈춤 분석, 리포트 그래프, PDF 저장
- 비로그인 사용자의 localStorage 기록 저장
- 자동 침묵 감지

## 명시적 제외

- 이력서, 자기소개서, 포트폴리오 업로드
- 합격 가능성 예측이나 점수화 ("합격률 70%" 같은 표현 금지)
- 실제 기업 기출 질문이라고 주장하는 것
- 로그인 필수화
- 이메일과 닉네임 외의 개인정보 수집 (실명, 전화번호, 프로필 사진 등)
- 음성 파일 저장
- 웹캠 영상 분석

## AI의 역할

- **하는 것**: 답변 구조 분석, 더 나은 표현 예시 제안
- **하지 않는 것**: 정답 판정, 합격 여부 판단
- 화면에 "참고용 피드백"임을 표시합니다.
- FAQ 챗봇과 압박 면접 질문은 AI를 쓰지 않고 미리 준비한 내용을 보여 줍니다.

## 개인정보 보호

- 개인정보 처리방침: `/privacy` (현재 버전 `2026-12-v11`). 처리 위탁(Supabase, Vercel), 국외 이전(Google Gemini), 보유 기간, 파기, 보호책임자를 적었습니다.
- AI 피드백, AI 꼬리질문, AI 코치는 사용자가 요청할 때 질문·답변 텍스트만 Gemini API로 보냅니다. AI 코치의 다음 도구 판단에는 적합도·글자 수·말버릇 횟수 같은 상태만 보냅니다. 음성 파일은 보내지 않습니다. Gemini API 무료 등급에서는 입력과 출력이 Google의 제품 개선에 쓰일 수 있어 전송 전에 화면에서 알립니다.
- 크롬 음성 인식은 음성을 Google 서버로 보낼 수 있어 처리방침에 적었습니다.
- Gemini API 키는 서버(Route Handler)에서만 씁니다.
- Supabase `service_role` 키는 로그 저장용 Edge Function 안에서만 씁니다. Supabase가 함수 환경변수로 넣어 주므로 프런트엔드 코드, `.env`, GitHub 어디에도 없습니다.
- 구글에서 받은 이름과 프로필 사진은 저장하지 않습니다.
- 모든 테이블에 RLS를 적용해 본인 데이터만 읽고 쓸 수 있게 했습니다. 서비스 로그는 관리자만 조회할 수 있습니다.
- 연습 기록과 관리자 활동 기록은 1년, 서비스 로그는 90일 뒤 pg_cron으로 자동 삭제합니다.
- 관리 문서는 [`docs/privacy/`](docs/privacy/)에 있습니다: 개인정보 관리대장, 접근권한 정의서, 외부 AI API 처리 현황표, 보호 테스트 결과서, 현행화 체크리스트.

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 프레임워크 | Next.js 16 (App Router, `cacheComponents`) + React 19 + TypeScript |
| 스타일 | Tailwind CSS 4 |
| 음성 | Web Speech API (SpeechRecognition, speechSynthesis) |
| LLM | Google Gemini API (`gemini-3.8-flash` 우선, `gemini-3.5-flash-lite`와 `gemini-3.6-flash` 대체, JSON 응답) |
| 서버 API | Next.js Route Handler (`app/api/feedback`, `app/api/follow-up`, `app/api/coach-plan`, `app/api/pressure-questions`) |
| 로그 수집 | Supabase Edge Function (Deno, `supabase/functions/log-event`) + Next.js `instrumentation-client.ts` |
| 인증 | Supabase Auth (구글 로그인, `@supabase/ssr`) |
| DB | Supabase PostgreSQL + RLS + pg_cron |
| 배포 | Vercel (`main`에 푸시하면 자동 배포) |

## DB 테이블

| 테이블 | 내용 |
| --- | --- |
| `profiles` | 닉네임 |
| `consents` | 동의 항목(`service`, `practice_sync`, `practice_content`), 버전, 동의·철회 시각 |
| `practice_sessions` | 면접 1회의 요약 수치, (선택 동의 시) AI 요약 |
| `practice_records` | 문항별 말 속도, 말버릇 횟수, 답변 시간, (선택 동의 시) 질문·답변 텍스트와 AI 피드백 |
| `admins` | 관리자 목록 |
| `posts` | 공지사항과 면접 후기 |
| `admin_audit_log` | 관리자 활동 기록 (일반 사용자는 접근 불가) |
| `faqs` | FAQ 질문, 답변, 카테고리, 공개 여부 |
| `service_logs` | 서비스 로그 (관리자만 조회) |
| `service_log_rate_limits` | 로그 요청 빈도 제한 카운터 (IP는 해시만, 접근 불가) |
| `service_daily_stats` | 로그 일별 집계 (방문, 면접 시작·완료, AI 성공·실패, 오류 수 등). 매일 00:30 KST 자동 갱신, 관리자만 조회 |

모든 사용자 데이터는 Auth 사용자 삭제 시 함께 삭제됩니다(`on delete cascade`). SQL은 `supabase/migrations/`에 있으며 Supabase SQL Editor에서 순서대로 실행합니다.

## 페이지

| 주소 | 내용 |
| --- | --- |
| `/` | 직무·유형·모드 선택 후 면접 시작 |
| `/interview` | 면접 진행과 결과 리포트 |
| `/speech-test` | 마이크 점검 |
| `/community` | 공지사항, 면접 후기 목록·글 보기·글쓰기 |
| `/faq` | 자주 묻는 질문 |
| `/mypage` | 닉네임, 동의 관리, 연습 기록, 회원 탈퇴 |
| `/signup`, `/onboarding` | 가입과 동의 |
| `/privacy` | 개인정보 처리방침 |
| `/admin/stats` | 서비스 통계 (관리자만) |

## 프로젝트 구조

```
app/
  layout.tsx              ← 공통 헤더, FAQ 챗봇 버튼, 오프라인 안내
  site-header.tsx         ← 반응형 헤더 (메가 메뉴, 모바일 스와이프 메뉴)
  mobile-qr-button.tsx    ← 지금 페이지를 휴대폰으로 여는 QR 버튼
  kakao-share-button.tsx  ← 카카오톡 공유 버튼
  offline-banner.tsx      ← 인터넷 끊김 안내
  faq-chat.tsx, faq-chat-widget.tsx ← 버튼식 FAQ 챗봇
  page.tsx                ← 면접 설정
  interview/              ← 면접 진행, 리포트, 면접관 아바타
  community/              ← 게시판 목록, 글 보기, 글쓰기
  faq/                    ← FAQ 페이지와 관리자 편집
  mypage/                 ← 마이페이지, 회원 탈퇴
  signup/, onboarding/, auth/callback/ ← 가입과 로그인
  privacy/                ← 개인정보 처리방침
  admin/stats/            ← 관리자 서비스 통계 (SVG 차트)
  api/feedback/           ← Gemini 피드백 API (키는 서버에서만 사용)
  api/follow-up/          ← Gemini 꼬리질문 API
instrumentation-client.ts ← 페이지 접속·처리되지 않은 오류 로그
lib/
  analysis.ts             ← 말 속도, 한국어 말버릇 집계
  feedback.ts, gemini-json.ts ← AI 피드백 요청과 모델 대체 순서
  practice-records.ts     ← 연습 기록 저장·조회
  posts.ts, community.ts  ← 게시판
  faq.ts, faqs-db.ts      ← FAQ
  account.ts              ← 동의, 처리방침 버전, 회원 탈퇴
  follow-up.ts            ← AI 꼬리질문 요청·응답 검증
  user-error.ts           ← 사용자에게 보여 줄 오류 문구
  logger.ts               ← 공통 로그 함수 sendLog()
  admin-stats.ts          ← 통계 화면 계산 (기간, 완료율, 평균 시간)
data/questions.json       ← 질문 은행
supabase/migrations/      ← 테이블, RLS, 자동 삭제 SQL
supabase/functions/log-event/ ← 로그 저장 Edge Function (검증, 빈도 제한)
docs/privacy/             ← 개인정보 관리 문서
```

## 실행 방법

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # 단위 테스트
npm run build
```

`.env.local`에 다음 값을 넣습니다. 파일은 GitHub에 올리지 않습니다.

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
GEMINI_API_KEY=...
NEXT_PUBLIC_KAKAO_JS_KEY=...   # 선택: 없으면 카카오톡 공유 버튼이 숨겨짐
```

Vercel에서는 **Settings → Environment Variables**에 같은 값을 넣고 다시 배포합니다.

### 면접관 음성 만들기

준비된 질문 78개의 음성은 [Supertonic 3](https://github.com/supertone-inc/supertonic)로 미리 만들어 `public/question-audio/`에 넣어 두었습니다. 컴퓨터에서 직접 만들므로 API 키와 사용량 제한이 없습니다.

```bash
pip install supertonic   # 처음 한 번
npm run audio            # 새 질문이나 문구가 바뀐 질문만 만듦
```

- 질문 문구를 바꾸고 음성을 다시 만들지 않으면 `npm test`가 실패하고, 앱에서는 브라우저 음성으로 읽습니다.
- 목소리는 `scripts/question-lines.mjs`에서 바꿉니다 (`F1`~`F5`, `M1`~`M5`).
- 모델 라이선스(OpenRAIL-M)에 따라 화면에 AI 음성임을 표시합니다.

### 카카오톡 공유 켜기 (선택)

1. [카카오디벨로퍼스](https://developers.kakao.com)에서 앱을 만들고 **앱 → 플랫폼 키 → JavaScript 키**를 복사
2. 같은 키의 **JavaScript SDK 도메인**과 **앱 → 제품 링크 관리 → 웹 도메인**에 배포 주소와 `http://localhost:3000` 등록
3. `NEXT_PUBLIC_KAKAO_JS_KEY`를 `.env.local`과 Vercel 환경변수에 넣고 다시 배포

### 로그 수집 켜기 (선택)

설정하지 않아도 앱은 그대로 동작하고 로그만 쌓이지 않습니다.

1. Supabase SQL Editor에서 `supabase/migrations/20261224000000_service_logs.sql` 실행
2. Edge Functions → Deploy a new function → 이름 `log-event`로 `supabase/functions/log-event/index.ts` 내용 배포, 함수 설정에서 **Verify JWT 끄기**
   (CLI: `supabase functions deploy log-event --no-verify-jwt`)
3. Edge Functions → Secrets에 `LOG_ALLOWED_ORIGINS`(허용 출처, 쉼표로 구분)와 `LOG_IP_SALT`(긴 임의 문자열) 추가
4. 확인: `select * from service_logs order by id desc limit 20;`

## 지원 환경

- PC 크롬/엣지
- 안드로이드 크롬
- 아이폰 사파리

시연은 휴대폰으로 접속 후 화면 미러링으로 진행합니다.

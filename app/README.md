# app/

Next.js App Router의 **페이지와 서버 API**가 들어가는 폴더입니다.
폴더 이름이 곧 주소(URL)가 됩니다.

| 경로 | 주소 | 역할 |
| --- | --- | --- |
| `page.tsx` | `/` | take2 첫 화면. 직무와 면접 유형을 선택해 연습 시작 |
| `interview-start-form.tsx` | 첫 화면 내 컴포넌트 | 일반/압박 모드 선택, 준비된 압박 질문 저장 |
| `interview/` | `/interview` | 면접 진행 화면 |
| `interview/interview-report.tsx` | 면접 완료 화면 | 말버릇 후보, 말 속도, 질문별 AI 피드백 |
| `mypage/` | `/mypage` | (P1) 회원 정보 관리 |
| `privacy/` | `/privacy` | (P1) 개인정보 처리방침 |
| `api/feedback/` | `/api/feedback` | LLM 피드백 서버 API |
| `layout.tsx` | 모든 페이지 | 공통 레이아웃, 로그인 버튼 |

## 규칙

- 화면 로직은 가볍게 두고, 계산과 저장은 `lib/`의 함수를 불러서 씁니다.
- LLM API 키는 `api/` 아래 서버 코드에서만 사용합니다.
- 압박면접 질문은 직무와 면접 유형에 맞춰 앱에 준비된 질문을 사용하며, Gemini API 호출 없이 시작합니다.
- AI 피드백은 사용자가 요청할 때만 질문·답변 텍스트를 Gemini API로 전송하며, 오디오 파일은 보내지 않고 앱 데이터베이스에도 저장하지 않습니다.

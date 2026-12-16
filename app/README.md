# app/

Next.js App Router의 **페이지와 서버 API**가 들어가는 폴더입니다.
폴더 이름이 곧 주소(URL)가 됩니다.

| 경로 | 주소 | 역할 |
| --- | --- | --- |
| `page.tsx` | `/` | 첫 화면. 직무(개발, PM, 디자인 등)와 면접 유형(인성, 직무) 선택, 데모 모드 시작 |
| `interview/` | `/interview` | 면접 진행 화면 |
| `report/` | `/report` | 결과 리포트 |
| `mypage/` | `/mypage` | (P1) 회원 정보 관리 |
| `privacy/` | `/privacy` | (P1) 개인정보 처리방침 |
| `api/feedback/` | `/api/feedback` | LLM 피드백 서버 API |
| `layout.tsx` | 모든 페이지 | 공통 레이아웃, 로그인 버튼 |

## 규칙

- 화면 로직은 가볍게 두고, 계산과 저장은 `lib/`의 함수를 불러서 씁니다.
- LLM API 키는 `api/` 아래 서버 코드에서만 사용합니다.

# lib/

여러 화면에서 함께 쓰는 **기능 코드**를 모아두는 폴더입니다. 화면(UI) 코드는 넣지 않습니다.

| 파일 | 역할 |
| --- | --- |
| `speech.ts` | Web Speech API 음성 인식 시작·종료, 받아 적은 글자 반환. 브라우저별 차이(`webkitSpeechRecognition`) 처리 |
| `analysis.ts` | 말 속도(분당 음절 수) 계산, 한국어 말버릇("그니까", "약간", "뭐랄까", "사실" 등) 횟수 집계 |
| `storage.ts` | 연습 기록 저장·불러오기. 비로그인은 localStorage, 로그인은 Supabase DB |
| `supabase.ts` | Supabase 클라이언트 생성 (공개 키만 사용) |

## 규칙

- `analysis.ts`는 순수 함수로 만들어서 마이크 없이도 테스트할 수 있게 합니다.
- DB에는 분석 수치만 저장하고, 답변 텍스트는 저장하지 않습니다.

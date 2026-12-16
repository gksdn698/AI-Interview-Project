# app/api/feedback/

**LLM 피드백 서버 API** (`POST /api/feedback`) — `route.ts` 파일이 여기에 들어갑니다.

LLM API 키를 브라우저에 노출하지 않기 위해 서버에서만 LLM을 호출합니다.

## 입력

```json
{ "question": "질문 문장", "answer": "받아 적은 답변 텍스트" }
```

## 출력 (고정 형식)

```json
{
  "good": "잘한 점 1개",
  "fix": ["고칠 점 1", "고칠 점 2"],
  "rewrite": "다시 쓴 예시"
}
```

## 규칙

- 평가 기준: STAR 구조, 두괄식, 길이
- 답변 텍스트는 저장하거나 로그에 남기지 않습니다.
- 정답 판정, 합격 여부 판단은 하지 않습니다.
- API 키는 `.env`(로컬)와 Vercel 환경변수에만 둡니다.

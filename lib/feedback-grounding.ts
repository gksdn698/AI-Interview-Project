import { countFillerWords, FILLER_WORDS } from "./analysis.ts";

export function groundFillerWordAdvice(advice: string, answer: string): string {
  const counts = countFillerWords(answer);
  const mentionsMissingFiller = FILLER_WORDS.some(
    (word) => advice.includes(word) && counts[word] === 0,
  );
  const mentionsMissingRepetition =
    /(반복|되풀이|같은 단어)/.test(advice) && counts["반복어"] === 0;

  if (!mentionsMissingFiller && !mentionsMissingRepetition) return advice;

  const observed = FILLER_WORDS.flatMap((word) =>
    counts[word] > 0 ? [`${word} ${counts[word]}회`] : [],
  );
  if (counts["반복어"] > 0) observed.push(`같은 단어 반복 ${counts["반복어"]}회`);

  if (observed.length === 0) {
    return "이 답변에서는 특정 말버릇 후보가 확인되지 않았어요. 문장 사이에 짧게 멈추고 핵심을 이어 말하는 연습을 해보세요.";
  }

  return `답변에서 ${observed.join(", ")}가 확인됐어요. 해당 부분에서 잠깐 멈춘 뒤 핵심 문장을 이어 말하는 연습을 해보세요.`;
}

import { countFillerWords, FILLER_WORDS, type FillerCounts, type FillerWord } from "./analysis.ts";

const QUOTED_TERM = /([‘'"“「『])([가-힣]{1,5})([’'"”」』])/g;

/** AI가 부르는 말버릇 이름을 앱에서 쓰는 표현으로 맞춘다. */
export function normalizeFillerTerminology(text: string): string {
  return text.replace(/군소음/g, "추임새");
}

function isFillerWord(term: string): term is FillerWord {
  return (FILLER_WORDS as readonly string[]).includes(term);
}

/** 셌던 말버릇 중 term으로 시작하는 단어가 하나뿐이면 그 단어 ("약" → "약간"). */
function expandTruncatedFiller(term: string, counts: FillerCounts): FillerWord | null {
  if (isFillerWord(term)) return null;
  const candidates = FILLER_WORDS.filter((word) => word.startsWith(term) && counts[word] > 0);
  return candidates.length === 1 ? candidates[0] : null;
}

/**
 * "‘약’을 줄이세요"처럼 따옴표 안의 말버릇 단어를 잘라 쓴 곳을 원래 단어로 되돌린다.
 * 따옴표 밖의 "약 3회"는 "대략"이라는 뜻일 수 있어 건드리지 않는다.
 */
function restoreTruncatedFillers(advice: string, counts: FillerCounts): string {
  return advice.replace(QUOTED_TERM, (match, open: string, term: string, close: string) => {
    const full = expandTruncatedFiller(term, counts);
    return full ? `${open}${full}${close}` : match;
  });
}

function mentionsUncountedFiller(advice: string, counts: FillerCounts): boolean {
  // 따옴표로 짚은 말버릇은 실제로 센 것이어야 한다.
  for (const match of advice.matchAll(QUOTED_TERM)) {
    const term = match[2];
    if (isFillerWord(term) && counts[term] === 0) return true;
  }
  // 두 글자 이상 말버릇은 따옴표 없이 써도 확인한다. 한 글자("그", "좀" 등)는 일반 문장에도 흔해서 제외.
  return FILLER_WORDS.some((word) => word.length >= 2 && counts[word] === 0 && advice.includes(word));
}

export function groundFillerWordAdvice(rawAdvice: string, answer: string): string {
  const counts = countFillerWords(answer);
  const advice = normalizeFillerTerminology(restoreTruncatedFillers(rawAdvice, counts));
  // "‘음’을 반복해서 썼어요"처럼 같은 추임새를 여러 번 쓴 것도 반복으로 볼 수 있다.
  const anyRepeated = counts["반복어"] > 0 || FILLER_WORDS.some((word) => counts[word] >= 2);
  const mentionsMissingRepetition = /(반복|되풀이|같은 단어)/.test(advice) && !anyRepeated;

  if (!mentionsUncountedFiller(advice, counts) && !mentionsMissingRepetition) return advice;

  const observed = FILLER_WORDS.flatMap((word) =>
    counts[word] > 0 ? [`‘${word}’ ${counts[word]}회`] : [],
  );
  if (counts["반복어"] > 0) observed.push(`같은 단어 반복 ${counts["반복어"]}회`);

  if (observed.length === 0) {
    return "이 답변에서는 특정 말버릇 후보가 확인되지 않았어요. 문장 사이에 짧게 멈추고 핵심을 이어 말하는 연습을 해보세요.";
  }

  return `답변에서 ${observed.join(", ")}가 확인됐어요. 해당 부분에서 잠깐 멈춘 뒤 핵심 문장을 이어 말하는 연습을 해보세요.`;
}

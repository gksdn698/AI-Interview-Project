// 말 습관 분석. 브라우저 API를 쓰지 않는 순수 함수만 둡니다 (마이크 없이 테스트 가능).

/**
 * 음절 수 세기.
 * - 한글은 글자 하나가 한 음절.
 * - 숫자는 자리마다 한 음절로 대충 셉니다 ("3" → 삼, "70" → 칠십). "100"(백)처럼 틀리는 경우가 있지만
 *   음성 인식 결과에 숫자가 많지 않아서 말 속도에는 영향이 작습니다.
 * - 영어 단어는 글자 2개를 한 음절로 어림합니다 (최소 1).
 */
export function countSyllables(text: string): number {
  const hangul = text.match(/[가-힣]/g)?.length ?? 0;
  const digits = text.match(/[0-9]/g)?.length ?? 0;
  const latin = (text.match(/[A-Za-z]+/g) ?? []).reduce((sum, w) => sum + Math.max(1, Math.round(w.length / 2)), 0);
  return hangul + digits + latin;
}

/** 분당 음절 수. 답변이 2초보다 짧으면 의미가 없어서 null. */
export function syllablesPerMinute(text: string, durationSec: number): number | null {
  if (durationSec < 2) return null;
  return Math.round(countSyllables(text) / (durationSec / 60));
}

/** 말 속도 구간. 기준값은 프로토타입에서 정한 임시값 (200~350 음절/분). */
export function speedLabel(spm: number | null): "느림" | "적당" | "빠름" | null {
  if (spm == null) return null;
  if (spm < 200) return "느림";
  if (spm > 350) return "빠름";
  return "적당";
}

export const FILLER_WORDS = [
  "음",
  "어",
  "그",
  "뭐",
  "좀",
  "그게",
  "약간",
  "그냥",
  "그니까",
  "그러니까",
  "뭐랄까",
  "아무튼",
] as const;
export const REPEATED_WORD_LABEL = "반복어" as const;

export type FillerWord = (typeof FILLER_WORDS)[number];
export type FillerCounts = Record<FillerWord | typeof REPEATED_WORD_LABEL, number>;

const FILLER_SET: ReadonlySet<string> = new Set(FILLER_WORDS);

/**
 * "그"는 "그 프로젝트에서"처럼 지시어로 더 자주 쓰여서, 추임새로 볼 수 있는 경우에만 센다.
 * - 바로 뒤에 쉼표·말줄임표·마침표가 오거나 답변의 끝일 때 ("그, 저는…")
 * - 다른 추임새와 붙어 있을 때 ("그 음", "음 그", "그 그")
 */
const PAUSE_AFTER = /^[^가-힣]*[,.…!?~]/;

/** 답변에서 등록한 말버릇 후보와 바로 이어지는 같은 단어의 반복 횟수를 센다. */
export function countFillerWords(text: string): FillerCounts {
  const counts = Object.fromEntries(
    [...FILLER_WORDS, REPEATED_WORD_LABEL].map((word) => [word, 0]),
  ) as FillerCounts;
  const tokens = [...text.matchAll(/[가-힣]+/g)].map((match) => ({
    word: match[0],
    end: (match.index ?? 0) + match[0].length,
  }));

  for (let index = 0; index < tokens.length; index += 1) {
    const { word, end } = tokens[index];
    const previous = tokens[index - 1]?.word;
    const next = tokens[index + 1]?.word;

    if (word === "그") {
      const pauseAfter = next === undefined || PAUSE_AFTER.test(text.slice(end));
      const besideFiller =
        (next !== undefined && FILLER_SET.has(next)) ||
        (previous !== undefined && FILLER_SET.has(previous));
      if (pauseAfter || besideFiller) counts["그"] += 1;
    } else if (FILLER_SET.has(word)) {
      counts[word as FillerWord] += 1;
    }

    // 추임새끼리의 반복("음 음")은 이미 추임새로 셌으므로 반복어로 다시 세지 않는다.
    if (previous === word && !FILLER_SET.has(word)) counts[REPEATED_WORD_LABEL] += 1;
  }

  return counts;
}

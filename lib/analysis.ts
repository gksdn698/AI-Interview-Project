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

export const FILLER_WORDS = ["음", "어", "그게", "약간", "그니까", "그러니까"] as const;

export type FillerCounts = Record<(typeof FILLER_WORDS)[number], number>;

/** 인식되거나 입력된 답변 텍스트에서 독립된 말버릇 단어를 센다. */
export function countFillerWords(text: string): FillerCounts {
  const counts = Object.fromEntries(FILLER_WORDS.map((word) => [word, 0])) as FillerCounts;
  const words = text.match(/[가-힣]+/g) ?? [];

  for (const word of words) {
    if (word in counts) counts[word as keyof FillerCounts] += 1;
  }

  return counts;
}

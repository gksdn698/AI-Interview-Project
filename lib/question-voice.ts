// 면접관 음성 고르기. 브라우저가 가진 한국어 음성 중 가장 자연스러운 것을 고릅니다.
// 음성 이름은 브라우저와 운영체제마다 달라서, 알려진 이름으로 순위를 매깁니다.

export type VoiceInfo = { name: string; lang: string; localService: boolean };

/** 기계음이 심하거나 장난스러운 음성. 다른 음성이 없을 때만 씁니다. */
const POOR_VOICE = /heami|espeak|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley/i;

function voiceScore(name: string): number {
  if (/natural|neural/i.test(name)) return 4; // 엣지의 온라인 음성 (SunHi, InJoon 등)
  if (/google|premium|enhanced|siri|프리미엄|고품질|향상/i.test(name)) return 3; // 크롬 온라인 음성, 애플 고품질 음성
  if (POOR_VOICE.test(name)) return 0;
  return 1;
}

/**
 * 가장 자연스러운 한국어 음성을 고릅니다. 없으면 undefined.
 * - speakerIndex: 압박면접의 면접관 번호. 같은 품질의 음성이 여러 개면 면접관마다 다른 음성을 씁니다.
 * - localOnly: 글자를 브라우저 회사 서버로 보내지 않는 기기 내 음성만 고릅니다.
 */
export function pickKoreanVoice<T extends VoiceInfo>(
  voices: readonly T[],
  { speakerIndex = 0, localOnly = false }: { speakerIndex?: number; localOnly?: boolean } = {},
): T | undefined {
  const candidates = voices.filter(
    (voice) => /^ko\b|^ko_/i.test(voice.lang) && (!localOnly || voice.localService),
  );
  if (candidates.length === 0) return undefined;
  const best = Math.max(...candidates.map((voice) => voiceScore(voice.name)));
  const top = candidates.filter((voice) => voiceScore(voice.name) === best);
  return top[speakerIndex % top.length];
}

/** 문장 단위로 나눕니다. 문장 사이에 자연스러운 쉼이 생기고, 긴 글이 중간에 끊기는 것도 줄어듭니다. */
export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.?!])\s+/).map((part) => part.trim()).filter(Boolean);
}

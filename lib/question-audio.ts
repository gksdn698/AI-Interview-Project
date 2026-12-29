// 미리 만든 면접관 음성 파일(public/question-audio) 찾기.
// 목록은 scripts/generate-question-audio.mjs가 data/question-audio.json에 기록합니다.

export type QuestionAudioEntry = { text: string; voice: string };
export type QuestionAudioManifest = Record<string, QuestionAudioEntry>;

/** 음성 파일 주소. 파일이 없거나, 질문 문구가 음성을 만든 뒤 바뀌었으면 null (브라우저 음성으로 읽음). */
export function questionAudioUrl(
  manifest: QuestionAudioManifest,
  question: { id: string; text: string },
): string | null {
  if (!Object.hasOwn(manifest, question.id) || manifest[question.id].text !== question.text) return null;
  return `/question-audio/${encodeURIComponent(question.id)}.mp3`;
}

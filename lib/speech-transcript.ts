export type TranscriptSegment = {
  transcript: string;
  isFinal: boolean;
};

export function updateTranscriptSegments(
  previous: readonly TranscriptSegment[],
  results: readonly TranscriptSegment[],
  resultIndex: number,
): TranscriptSegment[] {
  const start = Math.min(Math.max(0, resultIndex), results.length);
  const next = previous.slice(0, start);
  for (let index = start; index < results.length; index += 1) {
    next[index] = results[index];
  }
  return next;
}

export function splitTranscriptSegments(segments: readonly TranscriptSegment[]) {
  return {
    finalText: segments
      .filter((segment) => segment.isFinal)
      .map((segment) => segment.transcript)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
    interimText: segments
      .filter((segment) => !segment.isFinal)
      .map((segment) => segment.transcript)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  };
}

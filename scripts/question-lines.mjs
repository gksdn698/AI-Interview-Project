// 음성을 만들 질문과 목소리 목록.
import { readFileSync } from "node:fs";
import { interviewTypes, roles } from "../lib/interview-options.ts";
import { listPreparedPressureQuestions } from "../lib/pressure-questions.ts";

const STANDARD_VOICE = "F1";
/** 압박면접 면접관 순서: 실무 면접관, 팀 리드, 인사 담당자 (PRESSURE_PANEL_MEMBERS와 같은 순서). */
const PANEL_VOICES = ["M3", "M2", "F4"];

/** 일반 질문과 준비된 압박 질문 전체. */
export function listQuestionLines() {
  const bank = JSON.parse(readFileSync(new URL("../data/questions.json", import.meta.url), "utf8"));
  const standard = bank.questions.map(({ id, text }) => ({ id, text, voice: STANDARD_VOICE }));
  const pressure = roles.flatMap((role) =>
    interviewTypes.flatMap((type) =>
      listPreparedPressureQuestions(role.value, type.value).map(({ id, text, speakerIndex }) => ({
        id,
        text,
        voice: PANEL_VOICES[speakerIndex],
      })),
    ),
  );
  return [...standard, ...pressure];
}

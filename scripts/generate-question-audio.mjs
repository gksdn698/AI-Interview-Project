// 면접관 음성 파일 만들기: npm run audio
// - 이 컴퓨터에서 Supertonic 3로 만듭니다. API 키와 사용량 제한이 없습니다.
// - 준비: pip install supertonic (다른 파이썬을 쓰려면 PYTHON 환경변수에 경로를 적습니다)
// - 새 질문, 문구나 목소리가 바뀐 질문만 만듭니다.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { listQuestionLines } from "./question-lines.mjs";

const MANIFEST = new URL("../data/question-audio.json", import.meta.url);
const OUT_DIR = new URL("../public/question-audio/", import.meta.url);
const SCRIPT = fileURLToPath(new URL("./synthesize-questions.py", import.meta.url));

mkdirSync(OUT_DIR, { recursive: true });
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
const lines = listQuestionLines();
const fileOf = (id) => fileURLToPath(new URL(`${id}.mp3`, OUT_DIR));
const todo = lines.filter(({ id, text, voice }) => {
  const made = manifest[id];
  return made?.text !== text || made?.voice !== voice || !existsSync(fileOf(id));
});

console.log(`전체 ${lines.length}개 중 ${todo.length}개를 만듭니다.`);
if (todo.length > 0) {
  const python = spawn(process.env.PYTHON ?? "python3", [SCRIPT], { stdio: ["pipe", "pipe", "inherit"] });
  const exit = new Promise((resolve) => {
    python.on("error", () => resolve(1));
    python.on("close", resolve);
  });
  python.stdin.on("error", () => {}); // 파이썬이 먼저 끝난 경우. 아래에서 종료 코드로 알립니다.
  python.stdin.end(JSON.stringify(todo.map((line) => ({ ...line, speed: 1.0, out: fileOf(line.id) }))));

  const byId = new Map(lines.map((line) => [line.id, line]));
  let done = 0;
  for await (const id of createInterface({ input: python.stdout })) {
    const line = byId.get(id);
    if (!line) continue;
    manifest[id] = { text: line.text, voice: line.voice };
    const ordered = Object.fromEntries(lines.flatMap(({ id }) => (manifest[id] ? [[id, manifest[id]]] : [])));
    writeFileSync(MANIFEST, `${JSON.stringify(ordered, null, 2)}\n`);
    done += 1;
    console.log(`${done}/${todo.length} ${id} (${line.voice})`);
  }
  if ((await exit) !== 0) {
    console.error(`${done}개를 만들고 멈췄어요. 파이썬에 supertonic이 설치됐는지 확인하고 다시 실행하면 이어서 만들어요.`);
    process.exitCode = 1;
  }
}

import type { InterviewRole, InterviewType } from "./interview-options";

export type GeneratedPressureQuestion = {
  id: string;
  text: string;
};

export type PressureQuestionSet = {
  questions: GeneratedPressureQuestion[];
};

const preparedQuestions = {
  개발: {
    인성: [
      "협업 중 의견이 달랐던 경험을 말씀해 주세요. 상대방의 우려를 반영하지 않았을 때 생길 문제와 최종 선택의 근거를 설명해 주세요.",
      "기대만큼 성과를 내지 못한 경험에서 본인의 책임은 무엇이었나요? 당시 어떤 행동을 바꾸었고, 변화가 있었는지 근거를 들어 주세요.",
      "개발자로서 가장 자신 있는 강점을 하나 고르고, 그 강점이 실제 결과에 기여했다는 증거와 한계를 함께 설명해 주세요.",
    ],
    직무: [
      "최근 해결한 기술 문제의 근본 원인을 어떻게 검증했나요? 다른 원인 가설을 배제한 근거와 결과를 설명해 주세요.",
      "성능과 유지보수성 사이에서 선택했던 사례를 설명해 주세요. 포기한 대안과 그 결정으로 생긴 비용은 무엇이었나요?",
      "처음 접한 기술 문제를 해결한 순서를 말해 주세요. 잘못된 가정은 무엇이었고, 어떤 근거로 방향을 바꿨나요?",
    ],
  },
  PM: {
    인성: [
      "의견이 크게 갈린 상황에서 본인이 한 조율을 설명해 주세요. 상대방이 동의하지 않았다면 어떤 선택을 했을지 근거와 함께 말해 주세요.",
      "목표를 달성하지 못한 경험에서 본인이 놓친 신호는 무엇이었나요? 실패 책임을 다른 요인과 구분해 설명해 주세요.",
      "PM 역할에 적합한 자신의 강점이 무엇인지 말해 주세요. 그 강점이 드러난 결과와 반대로 부족했던 점도 설명해 주세요.",
    ],
    직무: [
      "사용자 문제의 우선순위를 정한 사례를 설명해 주세요. 더 많은 사용자에게 중요했던 문제가 따로 있었다면 왜 다른 문제를 먼저 처리했나요?",
      "요구사항이 불명확한 프로젝트에서 목표와 범위를 정한 과정을 말해 주세요. 결정의 근거와 반대 의견을 어떻게 확인했나요?",
      "제품 성과를 측정할 핵심 지표를 고른 이유를 설명해 주세요. 지표가 좋아도 실제 사용자 가치가 개선되지 않았다면 어떻게 알아챌 건가요?",
    ],
  },
  디자인: {
    인성: [
      "피드백을 받고 작업 방향을 바꾼 경험을 말해 주세요. 어떤 피드백은 받아들이지 않았으며, 그 판단의 근거는 무엇이었나요?",
      "협업자와 디자인 의견이 달랐던 경험을 설명해 주세요. 본인의 안을 고집하지 않은 기준과 최종 결과를 말해 주세요.",
      "디자이너로서 중요하게 여기는 원칙 하나와 그 원칙을 지키지 못했던 사례를 말해 주세요. 그때 어떤 선택을 했나요?",
    ],
    직무: [
      "사용자 조사에서 발견한 문제를 디자인으로 해결한 사례를 설명해 주세요. 조사 결과가 실제 개선으로 이어졌다는 근거는 무엇인가요?",
      "사용성과 시각적 완성도가 충돌한 상황에서 어떤 기준으로 결정했나요? 반대되는 선택의 장단점도 설명해 주세요.",
      "디자인을 실제 기능으로 구현하며 발생한 제약을 설명해 주세요. 어떤 요구사항을 조정했고, 개발팀과 합의한 기준은 무엇인가요?",
    ],
  },
} satisfies Record<InterviewRole, Record<InterviewType, readonly string[]>>;

const roleIds: Record<InterviewRole, string> = {
  개발: "dev",
  PM: "pm",
  디자인: "design",
};

const typeIds: Record<InterviewType, string> = {
  인성: "personality",
  직무: "job",
};

export function getPreparedPressureQuestionSet(
  role: InterviewRole,
  type: InterviewType,
): PressureQuestionSet {
  return {
    questions: preparedQuestions[role][type].map((text, index) => ({
      id: `prepared-${roleIds[role]}-${typeIds[type]}-${index + 1}`,
      text,
    })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isPressureQuestionSet(value: unknown): value is PressureQuestionSet {
  if (!isRecord(value) || !Array.isArray(value.questions) || value.questions.length !== 3) return false;
  const ids = new Set<string>();

  for (const question of value.questions) {
    if (
      !isRecord(question) ||
      typeof question.id !== "string" ||
      question.id.length === 0 ||
      typeof question.text !== "string" ||
      question.text.trim().length === 0 ||
      question.text.length > 300 ||
      ids.has(question.id)
    ) {
      return false;
    }
    ids.add(question.id);
  }

  return true;
}

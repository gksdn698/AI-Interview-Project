type InterviewerVariant = "lead" | "specialist" | "hr";

type InterviewerAvatarProps = {
  speaking: boolean;
  listening: boolean;
  variant?: InterviewerVariant;
};

const appearances: Record<
  InterviewerVariant,
  { backdrop: string; skin: string; hair: string; jacket: string; accent: string }
> = {
  lead: {
    backdrop: "#F6EDE3",
    skin: "#E8B994",
    hair: "#273447",
    jacket: "#314765",
    accent: "#D8794A",
  },
  specialist: {
    backdrop: "#E6EDF1",
    skin: "#C98F6F",
    hair: "#41434A",
    jacket: "#46545F",
    accent: "#587C8C",
  },
  hr: {
    backdrop: "#F2E6DE",
    skin: "#EFC5A5",
    hair: "#57403B",
    jacket: "#665063",
    accent: "#C57649",
  },
};

export default function InterviewerAvatar({
  speaking,
  listening,
  variant = "lead",
}: InterviewerAvatarProps) {
  const motionClass = speaking
    ? "interviewer-speaking"
    : listening
      ? "interviewer-listening"
      : "interviewer-idle";
  const appearance = appearances[variant];

  return (
    <svg viewBox="0 0 96 96" className={`h-full w-full ${motionClass}`} aria-hidden="true">
      <circle cx="48" cy="48" r="48" fill={appearance.backdrop} />
      <path d="M13 96c2-20 15-31 35-31s33 11 35 31H13Z" fill={appearance.jacket} />
      <path d="M39 54h18v13H39z" fill={appearance.skin} />
      <path d="M26 43c-4-1-6 2-5 6 1 4 3 6 6 6M70 43c4-1 6 2 5 6-1 4-3 6-6 6" fill={appearance.skin} />
      <path d="M26 40c0-17 9-27 22-27s22 10 22 27v7c0 15-9 24-22 24S26 62 26 47v-7Z" fill={appearance.skin} />
      {variant === "hr" ? (
        <path
          d="M26 42c-3-18 7-31 22-31s24 12 22 31l-5 17-7-5V34c-7-2-18-2-25 2v18l-7 5-4-17Z"
          fill={appearance.hair}
        />
      ) : (
        <path
          d="M26 42c-3-19 6-32 22-32 17 0 25 12 22 31-4-2-8-7-10-12-7 6-18 9-34 9v4Z"
          fill={appearance.hair}
        />
      )}
      <path d="M31 38c2 2 4 3 7 3M58 41c3 0 5-1 7-3" fill="none" stroke={appearance.hair} strokeLinecap="round" strokeWidth="2.5" />
      <circle className="interviewer-eye" cx="39" cy="47" r="1.8" fill="#332A27" />
      <circle className="interviewer-eye" cx="57" cy="47" r="1.8" fill="#332A27" />
      {variant === "specialist" && (
        <g fill="none" stroke="#39434C" strokeWidth="1.5">
          <circle cx="39" cy="47" r="5" />
          <circle cx="57" cy="47" r="5" />
          <path d="M44 47h8" />
        </g>
      )}
      {speaking ? (
        <path
          className="interviewer-mouth-talking"
          d="M43 57c2-4 8-4 10 0-1 5-9 5-10 0Z"
          fill="#A65F51"
        />
      ) : (
        <path d="M43 58c3 2 7 2 10 0" fill="none" stroke="#A65F51" strokeLinecap="round" strokeWidth="2" />
      )}
      <path d="m46 68 2 2 2-2-1 6h-2l-1-6Z" fill={appearance.accent} />
    </svg>
  );
}

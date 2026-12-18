type InterviewerVariant = "lead" | "specialist" | "hr";

type InterviewerAvatarProps = {
  speaking: boolean;
  listening: boolean;
  variant?: InterviewerVariant;
};

const appearances: Record<
  InterviewerVariant,
  {
    backdrop: string;
    skin: string;
    skinShade: string;
    hair: string;
    hairLight: string;
    jacket: string;
    jacketShade: string;
    accent: string;
    shirt: string;
  }
> = {
  lead: {
    backdrop: "#E8D9CA",
    skin: "#E9B993",
    skinShade: "#C98F6F",
    hair: "#283447",
    hairLight: "#40536A",
    jacket: "#344B67",
    jacketShade: "#24364D",
    accent: "#B86343",
    shirt: "#F3E8D9",
  },
  specialist: {
    backdrop: "#DCE7E9",
    skin: "#C98F6F",
    skinShade: "#A86C54",
    hair: "#383B40",
    hairLight: "#555C61",
    jacket: "#46545F",
    jacketShade: "#303C46",
    accent: "#537E8D",
    shirt: "#E8E7DF",
  },
  hr: {
    backdrop: "#EADBD8",
    skin: "#EFC5A5",
    skinShade: "#D09C7C",
    hair: "#523B39",
    hairLight: "#75544D",
    jacket: "#665063",
    jacketShade: "#49394E",
    accent: "#AA604C",
    shirt: "#F1E5D9",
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
    <svg viewBox="0 0 128 128" className={`h-full w-full ${motionClass}`} aria-hidden="true">
      <defs>
        <linearGradient id={`jacket-${variant}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={appearance.jacket} />
          <stop offset="1" stopColor={appearance.jacketShade} />
        </linearGradient>
        <linearGradient id={`skin-${variant}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={appearance.skin} />
          <stop offset="1" stopColor={appearance.skinShade} />
        </linearGradient>
        <linearGradient id={`hair-${variant}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={appearance.hairLight} />
          <stop offset="0.55" stopColor={appearance.hair} />
          <stop offset="1" stopColor={appearance.hair} />
        </linearGradient>
        <radialGradient id={`backdrop-${variant}`} cx="35%" cy="25%" r="80%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.68" />
          <stop offset="1" stopColor={appearance.backdrop} />
        </radialGradient>
      </defs>
      <circle cx="64" cy="64" r="64" fill={`url(#backdrop-${variant})`} />
      <circle cx="64" cy="64" r="55" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />

      <path d="M14 128c2-25 20-40 50-40s48 15 50 40H14Z" fill={`url(#jacket-${variant})`} />
      <path d="M49 73h30v25H49z" fill={`url(#skin-${variant})`} />

      {variant === "hr" ? (
        <path
          d="M35 55c-8-26 4-43 29-43 24 0 37 17 29 44l-2 30-16-9H48l-12 9-3-31Z"
          fill={`url(#hair-${variant})`}
        />
      ) : (
        <path
          d="M32 55c-8-27 5-44 32-44 26 0 39 18 31 45l-5 23H39l-7-24Z"
          fill={`url(#hair-${variant})`}
        />
      )}

      <path d="M38 52c-7-2-10 3-8 9 1 5 4 8 9 8M90 52c7-2 10 3 8 9-1 5-4 8-9 8" fill={`url(#skin-${variant})`} />
      <path
        d="M38 43c0-20 11-31 26-31s26 11 26 31v15c0 21-10 33-26 33S38 79 38 58V43Z"
        fill={`url(#skin-${variant})`}
      />
      <path d="M39 66c2 10 5 17 10 22l-5 6c-7-5-12-14-13-24l8-4ZM89 66c-2 10-5 17-10 22l5 6c7-5 12-14 13-24l-8-4Z" fill={appearance.skinShade} opacity="0.24" />

      {variant === "hr" ? (
        <path
          d="M36 51c-5-25 8-39 28-39 21 0 31 14 28 37-8-5-13-14-15-23-10 10-22 16-40 16l-1 9Z"
          fill={`url(#hair-${variant})`}
        />
      ) : variant === "specialist" ? (
        <path
          d="M34 49c-6-21 7-38 29-38 22 0 33 14 30 37-7-3-12-9-15-17-8 8-22 13-43 13l-1 5Z"
          fill={`url(#hair-${variant})`}
        />
      ) : (
        <path
          d="M34 49c-6-24 7-39 30-39 23 0 34 15 30 38-7-4-12-10-15-19-9 9-23 14-44 15l-1 5Z"
          fill={`url(#hair-${variant})`}
        />
      )}
      <path d="M43 40c4-3 9-4 14-2M70 38c5-2 10-1 14 2" fill="none" stroke={appearance.hair} strokeLinecap="round" strokeWidth="2.5" />
      <g>
        <ellipse cx="51" cy="49" rx="4.3" ry="3.3" fill="#FFF8F0" />
        <circle cx="52" cy="49" r="2" fill="#49352F" />
        <circle cx="52.7" cy="48.4" r="0.65" fill="#FFFFFF" />
      </g>
      <g>
        <ellipse cx="77" cy="49" rx="4.3" ry="3.3" fill="#FFF8F0" />
        <circle cx="76" cy="49" r="2" fill="#49352F" />
        <circle cx="76.7" cy="48.4" r="0.65" fill="#FFFFFF" />
      </g>
      {variant === "specialist" && (
        <g fill="none" stroke="#3C4B56" strokeWidth="1.8">
          <rect x="43" y="42" width="17" height="14" rx="5" />
          <rect x="68" y="42" width="17" height="14" rx="5" />
          <path d="M60 48h8M42 47l-4-2M85 47l4-2" />
        </g>
      )}
      <path d="M64 51c-1 4-3 8-3 10 1 1 3 2 5 1" fill="none" stroke={appearance.skinShade} strokeLinecap="round" strokeWidth="1.7" />
      <ellipse cx="47" cy="61" rx="5" ry="2.5" fill="#D98573" opacity="0.17" />
      <ellipse cx="81" cy="61" rx="5" ry="2.5" fill="#D98573" opacity="0.17" />
      {speaking ? (
        <g className="interviewer-mouth-talking">
          <path d="M57 67c4-4 11-4 15 0-1 6-13 7-15 0Z" fill="#974F49" />
          <path d="M60 66.4c2.5-1 5.5-1 8 0" fill="none" stroke="#FFF1E8" strokeLinecap="round" strokeWidth="1.4" />
        </g>
      ) : (
        <path d="M58 67c4 3 10 3 14 0" fill="none" stroke="#974F49" strokeLinecap="round" strokeWidth="2.4" />
      )}

      <path d="m48 89 16 15-8 24H14c1-21 14-34 34-39ZM80 89 64 104l8 24h42c-1-21-14-34-34-39Z" fill={`url(#jacket-${variant})`} />
      <path d="m48 89 16 15-8 9-12-18 4-6ZM80 89l-16 15 8 9 12-18-4-6Z" fill={appearance.jacket} opacity="0.85" />
      <path d="m47 89 17 15 17-15-8-7H55l-8 7Z" fill={appearance.shirt} />
      <path d="m59 88 5 5 5-5-2-5h-6l-2 5Z" fill={appearance.accent} />
      <path d="m62 91 2 2 2-2-1 13h-2l-1-13Z" fill={appearance.accent} />
    </svg>
  );
}

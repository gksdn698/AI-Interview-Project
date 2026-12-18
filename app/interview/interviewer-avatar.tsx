type InterviewerVariant = "hamster" | "cat" | "dog" | "rabbit";

type InterviewerAvatarProps = {
  speaking: boolean;
  listening: boolean;
  variant?: InterviewerVariant;
};

export const PRESSURE_PANEL_MEMBERS = [
  { title: "실무 면접관", variant: "cat" },
  { title: "팀 리드", variant: "dog" },
  { title: "인사 담당자", variant: "rabbit" },
] as const;

const appearances: Record<
  InterviewerVariant,
  {
    backdrop: string;
    fur: string;
    furShade: string;
    innerEar: string;
    muzzle: string;
    cheek: string;
    outline: string;
  }
> = {
  hamster: {
    backdrop: "#F6EACD",
    fur: "#F5DFAF",
    furShade: "#C99B5E",
    innerEar: "#E99A9B",
    muzzle: "#FFF3DA",
    cheek: "#EB8F98",
    outline: "#58463F",
  },
  cat: {
    backdrop: "#E7EDF3",
    fur: "#F7F4EE",
    furShade: "#909BAA",
    innerEar: "#E99BA1",
    muzzle: "#FFFFFF",
    cheek: "#EA929D",
    outline: "#514B4D",
  },
  dog: {
    backdrop: "#F7E8D0",
    fur: "#DDA56D",
    furShade: "#A86F4B",
    innerEar: "#C77D75",
    muzzle: "#FFF0D7",
    cheek: "#E98E88",
    outline: "#59463E",
  },
  rabbit: {
    backdrop: "#F4E7EC",
    fur: "#FFF7F1",
    furShade: "#E2C7C4",
    innerEar: "#E99AA6",
    muzzle: "#FFFFFF",
    cheek: "#E98FA0",
    outline: "#594A4D",
  },
};

const outlineWidth = 3.5;

export default function InterviewerAvatar({
  speaking,
  listening,
  variant = "hamster",
}: InterviewerAvatarProps) {
  const motionClass = speaking
    ? "interviewer-speaking"
    : listening
      ? "interviewer-listening"
      : "interviewer-idle";
  const appearance = appearances[variant];

  return (
    <svg viewBox="0 0 128 128" className={`h-full w-full ${motionClass}`} aria-hidden="true">
      <circle cx="64" cy="64" r="64" fill={appearance.backdrop} />
      <circle cx="64" cy="64" r="55" fill="none" stroke="#FFFFFF" strokeOpacity="0.62" strokeWidth="2" />

      {variant === "cat" && (
        <path
          d="M88 96c14 7 24-2 21-11-2-7-9-7-11-1"
          fill="none"
          stroke={appearance.outline}
          strokeLinecap="round"
          strokeWidth="5"
        />
      )}
      {variant === "dog" && (
        <path
          d="M88 93c14 1 18-7 13-12-4-4-9-1-8 4"
          fill="none"
          stroke={appearance.outline}
          strokeLinecap="round"
          strokeWidth="5"
        />
      )}
      {variant === "rabbit" && (
        <circle cx="93" cy="98" r="8" fill={appearance.fur} stroke={appearance.outline} strokeWidth={outlineWidth} />
      )}

      <path
        d={
          variant === "dog"
            ? "M39 81c4-12 13-17 25-17s21 5 25 17c5 12 4 25 1 33-2 6-7 9-12 8-6-1-10-7-14-7s-8 6-14 7c-5 1-10-2-12-8-3-8-4-21 1-33Z"
            : "M37 81c4-12 15-17 27-17s23 5 27 17c5 12 4 25 1 33-2 6-7 9-13 8-6-1-10-7-15-7s-8 6-15 7c-6 1-11-2-13-8-3-8-4-21 1-33Z"
        }
        fill={appearance.fur}
        stroke={appearance.outline}
        strokeLinejoin="round"
        strokeWidth={outlineWidth}
      />
      <ellipse cx="64" cy="99" rx="11" ry="14" fill={appearance.muzzle} />
      <path d="M50 112c1 5 4 8 8 8M78 112c-1 5-4 8-8 8" fill="none" stroke={appearance.outline} strokeLinecap="round" strokeWidth="3" />
      <ellipse cx="41" cy="95" rx="8" ry="7" fill={appearance.fur} stroke={appearance.outline} strokeWidth="3" />
      <ellipse cx="87" cy="95" rx="8" ry="7" fill={appearance.fur} stroke={appearance.outline} strokeWidth="3" />

      {variant === "hamster" && (
        <g>
          <circle cx="43" cy="39" r="11" fill={appearance.fur} stroke={appearance.outline} strokeWidth={outlineWidth} />
          <circle cx="85" cy="39" r="11" fill={appearance.fur} stroke={appearance.outline} strokeWidth={outlineWidth} />
          <circle cx="43" cy="39" r="5" fill={appearance.innerEar} />
          <circle cx="85" cy="39" r="5" fill={appearance.innerEar} />
        </g>
      )}
      {variant === "cat" && (
        <g>
          <path
            d="M32 54 28 20c0-3 2-4 5-2l27 20 8-1 28-19c3-2 5 0 4 3l-5 35Z"
            fill={appearance.furShade}
            stroke={appearance.outline}
            strokeLinejoin="round"
            strokeWidth={outlineWidth}
          />
          <path d="m36 39-2-12 16 12ZM91 39l2-12-16 12Z" fill={appearance.innerEar} />
        </g>
      )}
      {variant === "dog" && (
        <g>
          <path
            d="M38 40c-14-12-25-4-24 13 0 17 8 27 20 23l12-22ZM90 40c14-12 25-4 24 13 0 17-8 27-20 23L82 54Z"
            fill={appearance.furShade}
            stroke={appearance.outline}
            strokeLinejoin="round"
            strokeWidth={outlineWidth}
          />
          <path d="M31 49c-2-7 0-12 5-15M97 49c2-7 0-12-5-15" fill="none" stroke={appearance.innerEar} strokeLinecap="round" strokeWidth="3" />
        </g>
      )}
      {variant === "rabbit" && (
        <g>
          <path
            d="M47 51C30 35 33 5 44 5c12 0 17 28 17 46ZM73 50c-2-25 8-45 19-41 12 4 5 34-10 49Z"
            fill={appearance.fur}
            stroke={appearance.outline}
            strokeLinejoin="round"
            strokeWidth={outlineWidth}
          />
          <path d="M44 36c-5-10-5-20-2-20 5-1 10 11 11 21ZM80 38c2-12 7-21 11-19 4 2 0 14-6 23Z" fill={appearance.innerEar} />
        </g>
      )}

      <g transform="translate(0 -4)">
      <path
        d={
          variant === "cat"
            ? "M30 54 29 44 51 35c8-3 18-3 26 0l22 9-1 10c4 21-10 35-34 35S26 75 30 54Z"
            : variant === "dog"
              ? "M31 53c-4-16 9-28 25-28 4-7 13-8 17-2 16-2 27 11 24 27 5 20-10 34-33 34S26 73 31 53Z"
              : variant === "rabbit"
                ? "M31 58c0-19 13-31 33-31s33 12 33 31c0 20-13 33-33 33S31 78 31 58Z"
                : "M31 56c0-19 13-30 33-30s33 11 33 30c8 7 7 20-1 27-7 7-17 10-32 10s-25-3-32-10c-8-7-9-20-1-27Z"
        }
        fill={appearance.fur}
        stroke={appearance.outline}
        strokeLinejoin="round"
        strokeWidth={outlineWidth}
      />

      {variant === "dog" && (
        <path d="M51 32c3-6 10-7 13-2 5-5 11-3 12 2-3 6-10 7-13 3-4 4-10 3-12-3Z" fill={appearance.furShade} />
      )}
      {variant === "hamster" && (
        <g fill={appearance.muzzle}>
          <ellipse cx="43" cy="67" rx="12" ry="10" />
          <ellipse cx="85" cy="67" rx="12" ry="10" />
          <ellipse cx="64" cy="67" rx="10" ry="8" />
        </g>
      )}
      {variant === "cat" && (
        <g fill={appearance.muzzle}>
          <ellipse cx="51" cy="68" rx="12" ry="10" />
          <ellipse cx="77" cy="68" rx="12" ry="10" />
        </g>
      )}
      {variant === "dog" && <ellipse cx="64" cy="67" rx="18" ry="13" fill={appearance.muzzle} />}
      {variant === "rabbit" && <ellipse cx="64" cy="67" rx="10" ry="7" fill={appearance.muzzle} />}

      <ellipse cx="43" cy="67" rx="6.5" ry="4" fill={appearance.cheek} opacity="0.76" />
      <ellipse cx="85" cy="67" rx="6.5" ry="4" fill={appearance.cheek} opacity="0.76" />
      <circle cx="51" cy="55" r="3.3" fill={appearance.outline} />
      <circle cx="77" cy="55" r="3.3" fill={appearance.outline} />

      {variant === "dog" ? (
        <ellipse cx="64" cy="64" rx="5" ry="3.5" fill={appearance.outline} />
      ) : variant === "cat" ? (
        <path d="M61 63c1-3 5-3 6 0l-3 3-3-3Z" fill={appearance.innerEar} />
      ) : (
        <ellipse cx="64" cy="64" rx="2.7" ry="2" fill={appearance.innerEar} />
      )}
      {variant === "cat" && (
        <path d="M24 64 13 61M24 71 13 72M104 64l11-3M104 71l11 1" stroke={appearance.outline} strokeLinecap="round" strokeWidth="2.5" />
      )}
      {variant === "dog" && (
        <g fill={appearance.furShade}>
          <circle cx="46" cy="70" r="1.7" />
          <circle cx="51" cy="73" r="1.5" />
          <circle cx="82" cy="70" r="1.7" />
          <circle cx="77" cy="73" r="1.5" />
        </g>
      )}

      {speaking ? (
        <g className="interviewer-mouth-talking">
          <path
            d="M59 71c0-4 4-6 6-2 3-4 7-2 7 2 0 7-13 7-13 0Z"
            fill="#754B49"
            stroke={appearance.outline}
            strokeLinejoin="round"
            strokeWidth="1.5"
          />
          <path d="M62 75c2 2 4 2 6 0" fill="none" stroke="#EE9298" strokeLinecap="round" strokeWidth="2" />
        </g>
      ) : (
        <path
          d="M60 70c2 3 6 3 8 0"
          fill="none"
          stroke={appearance.outline}
          strokeLinecap="round"
          strokeWidth="2.5"
        />
      )}
      </g>
    </svg>
  );
}

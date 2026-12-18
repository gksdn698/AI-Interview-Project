type InterviewerVariant = "hamster" | "cat" | "dog" | "rabbit";

type InterviewerAvatarProps = {
  speaking: boolean;
  listening: boolean;
  variant?: InterviewerVariant;
};

const appearances: Record<
  InterviewerVariant,
  {
    backdrop: string;
    fur: string;
    furShade: string;
    innerEar: string;
    muzzle: string;
    jacket: string;
    jacketShade: string;
    shirt: string;
    tie: string;
    cheek: string;
    outline: string;
  }
> = {
  hamster: {
    backdrop: "#F4E7C8",
    fur: "#F6E2B8",
    furShade: "#C99B5E",
    innerEar: "#E99A9B",
    muzzle: "#FFF4DD",
    jacket: "#708774",
    jacketShade: "#4D6657",
    shirt: "#FFF9EC",
    tie: "#D98B55",
    cheek: "#E88791",
    outline: "#58463F",
  },
  cat: {
    backdrop: "#E3EAF1",
    fur: "#F8F5F0",
    furShade: "#8794A5",
    innerEar: "#E99C9C",
    muzzle: "#FFFFFF",
    jacket: "#71879A",
    jacketShade: "#506779",
    shirt: "#FFF9F0",
    tie: "#D98B70",
    cheek: "#E88D9A",
    outline: "#4B4548",
  },
  dog: {
    backdrop: "#F4E2C8",
    fur: "#E8B875",
    furShade: "#A86F4B",
    innerEar: "#C77D75",
    muzzle: "#FFF0D7",
    jacket: "#77866B",
    jacketShade: "#52634D",
    shirt: "#FFF8E9",
    tie: "#C98254",
    cheek: "#E88B87",
    outline: "#58453D",
  },
  rabbit: {
    backdrop: "#F0E2E9",
    fur: "#FFF6F0",
    furShade: "#DABCB8",
    innerEar: "#E99AA6",
    muzzle: "#FFFFFF",
    jacket: "#8A7890",
    jacketShade: "#65566E",
    shirt: "#FFF9F1",
    tie: "#D88B82",
    cheek: "#E9899B",
    outline: "#55464A",
  },
};

const strokeWidth = 4;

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

      <path
        d="M17 128c2-24 19-39 47-39s45 15 47 39H17Z"
        fill={appearance.jacket}
        stroke={appearance.outline}
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />
      <path
        d="m48 92 16 15 16-15-8-7H56l-8 7Z"
        fill={appearance.shirt}
        stroke={appearance.outline}
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <path
        d="m60 91 4 5 4-5-2-3h-4l-2 3Zm2 5h4l3 17-5 5-5-5 3-17Z"
        fill={appearance.tie}
        stroke={appearance.outline}
        strokeLinejoin="round"
        strokeWidth="2"
      />

      {variant === "hamster" && (
        <g stroke={appearance.outline} strokeLinejoin="round" strokeWidth={strokeWidth}>
          <ellipse cx="42" cy="39" rx="11" ry="12" fill={appearance.fur} />
          <ellipse cx="86" cy="39" rx="11" ry="12" fill={appearance.fur} />
          <ellipse cx="42" cy="40" rx="5" ry="6" fill={appearance.innerEar} stroke="none" />
          <ellipse cx="86" cy="40" rx="5" ry="6" fill={appearance.innerEar} stroke="none" />
        </g>
      )}
      {variant === "cat" && (
        <g stroke={appearance.outline} strokeLinejoin="round" strokeWidth={strokeWidth}>
          <path d="M33 49 30 19l27 17 7-4 7 4 27-17-3 30Z" fill={appearance.furShade} />
          <path d="m37 39-2-12 15 10ZM91 39l2-12-15 10Z" fill={appearance.innerEar} stroke="none" />
        </g>
      )}
      {variant === "dog" && (
        <g stroke={appearance.outline} strokeLinejoin="round" strokeWidth={strokeWidth}>
          <path d="M37 37c-16-10-25 1-22 22 2 15 10 23 22 17l8-21Z" fill={appearance.furShade} />
          <path d="M91 37c16-10 25 1 22 22-2 15-10 23-22 17l-8-21Z" fill={appearance.furShade} />
        </g>
      )}
      {variant === "rabbit" && (
        <g stroke={appearance.outline} strokeLinejoin="round" strokeWidth={strokeWidth}>
          <path d="M47 48C31 33 33 4 43 5c12 1 17 28 17 43Z" fill={appearance.fur} />
          <path d="M75 47c-2-21 7-43 18-40 12 3 6 32-9 47Z" fill={appearance.fur} />
          <path d="M44 35c-5-10-5-19-2-20 5-1 9 10 10 19ZM81 38c2-12 7-21 11-19 4 2 0 13-6 22Z" fill={appearance.innerEar} stroke="none" />
        </g>
      )}

      <path
        d={
          variant === "cat"
            ? "M29 56c0-19 14-30 35-30s35 11 35 30v9c0 19-14 31-35 31S29 84 29 65v-9Z"
            : variant === "dog"
              ? "M29 57c0-20 14-31 35-31s35 11 35 31c0 22-14 36-35 36S29 79 29 57Z"
              : variant === "rabbit"
                ? "M31 60c0-20 13-31 33-31s33 11 33 31c0 21-13 34-33 34S31 81 31 60Z"
                : "M29 58c0-21 14-32 35-32s35 11 35 32c0 21-14 35-35 35S29 79 29 58Z"
        }
        fill={appearance.fur}
        stroke={appearance.outline}
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />

      {variant === "hamster" && (
        <path
          d="M52 33c3-5 8-6 12-1 4-5 9-4 12 1-2 6-8 7-12 4-4 3-10 2-12-4Z"
          fill={appearance.furShade}
        />
      )}
      {variant === "cat" && (
        <path d="M66 31c12 0 23 3 29 11-8-3-15-4-22-3-8-3-15-3-23 0 3-5 9-8 16-8Z" fill={appearance.furShade} />
      )}
      {variant === "dog" && (
        <path d="M58 31c4-5 9-4 11 1 4-3 8-1 8 4-4 5-9 4-12 1-4 3-9 2-11-2 0-2 1-3 4-4Z" fill={appearance.furShade} />
      )}
      {variant === "cat" && (
        <>
          <path d="M24 64 12 60M25 72 12 73M104 64l12-4M103 72l13 1" stroke={appearance.outline} strokeLinecap="round" strokeWidth="2.5" />
          <path d="M43 69c-8-3-13-2-18 1M85 69c8-3 13-2 18 1" fill="none" stroke={appearance.furShade} strokeLinecap="round" strokeWidth="3" />
        </>
      )}

      {variant === "dog" && (
        <g>
          <ellipse cx="64" cy="67" rx="18" ry="12" fill={appearance.muzzle} />
          <circle cx="47" cy="69" r="1.8" fill={appearance.furShade} />
          <circle cx="52" cy="72" r="1.5" fill={appearance.furShade} />
          <circle cx="81" cy="69" r="1.8" fill={appearance.furShade} />
          <circle cx="76" cy="72" r="1.5" fill={appearance.furShade} />
        </g>
      )}
      {variant === "hamster" && (
        <g fill={appearance.muzzle}>
          <ellipse cx="48" cy="68" rx="11" ry="9" />
          <ellipse cx="80" cy="68" rx="11" ry="9" />
          <ellipse cx="64" cy="67" rx="9" ry="7" />
        </g>
      )}
      {variant === "cat" && (
        <path d="M43 69c2-7 9-10 21-7 12-3 19 0 21 7-4 10-13 14-21 14s-17-4-21-14Z" fill={appearance.muzzle} />
      )}
      {variant === "rabbit" && (
        <ellipse cx="64" cy="68" rx="12" ry="8" fill={appearance.muzzle} />
      )}

      <ellipse cx="44" cy="68" rx="6" ry="3.5" fill={appearance.cheek} opacity="0.72" />
      <ellipse cx="84" cy="68" rx="6" ry="3.5" fill={appearance.cheek} opacity="0.72" />
      <circle cx="51" cy="55" r="3.3" fill={appearance.outline} />
      <circle cx="77" cy="55" r="3.3" fill={appearance.outline} />
      <circle cx="52" cy="54" r="0.9" fill="#FFFFFF" />
      <circle cx="78" cy="54" r="0.9" fill="#FFFFFF" />

      {variant === "dog" ? (
        <ellipse cx="64" cy="64" rx="5" ry="3.5" fill={appearance.outline} />
      ) : variant === "cat" ? (
        <path d="M61 63c1-3 5-3 6 0l-3 3-3-3Z" fill={appearance.innerEar} />
      ) : (
        <ellipse cx="64" cy="64" rx="2.7" ry="2" fill={appearance.innerEar} />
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
    </svg>
  );
}

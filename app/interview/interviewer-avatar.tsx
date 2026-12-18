type InterviewerVariant = "hamster" | "hedgehog" | "capybara" | "owl";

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
    spines: string;
    jacket: string;
    jacketShade: string;
    accent: string;
    shirt: string;
    cheek: string;
    muzzle: string;
  }
> = {
  hamster: {
    backdrop: "#F1E5C9",
    fur: "#F4E2B9",
    furShade: "#D4B47F",
    innerEar: "#DE9695",
    spines: "#D4B47F",
    jacket: "#637B68",
    jacketShade: "#405A4D",
    accent: "#D18A55",
    shirt: "#FFF7E8",
    cheek: "#E88991",
    muzzle: "#F9F0D8",
  },
  hedgehog: {
    backdrop: "#E8DDD1",
    fur: "#E5B47F",
    furShade: "#B77D54",
    innerEar: "#D58C80",
    spines: "#59483D",
    jacket: "#526A77",
    jacketShade: "#354C5B",
    accent: "#CB8454",
    shirt: "#F9F1E5",
    cheek: "#DC9290",
    muzzle: "#F4D9B7",
  },
  capybara: {
    backdrop: "#E1E9DD",
    fur: "#B9825F",
    furShade: "#8C5D45",
    innerEar: "#9E6256",
    spines: "#B9825F",
    jacket: "#6A776E",
    jacketShade: "#46564E",
    accent: "#D08A54",
    shirt: "#F8F0E4",
    cheek: "#D98981",
    muzzle: "#DDB794",
  },
  owl: {
    backdrop: "#E5E0F0",
    fur: "#969BB0",
    furShade: "#687087",
    innerEar: "#D2A99A",
    spines: "#69627E",
    jacket: "#645E78",
    jacketShade: "#46435F",
    accent: "#C98269",
    shirt: "#F6F0E7",
    cheek: "#D9939C",
    muzzle: "#F0E8DB",
  },
};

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
      <defs>
        <linearGradient id={`jacket-${variant}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={appearance.jacket} />
          <stop offset="1" stopColor={appearance.jacketShade} />
        </linearGradient>
        <linearGradient id={`fur-${variant}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={appearance.fur} />
          <stop offset="1" stopColor={appearance.furShade} />
        </linearGradient>
        <radialGradient id={`backdrop-${variant}`} cx="35%" cy="25%" r="80%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.68" />
          <stop offset="1" stopColor={appearance.backdrop} />
        </radialGradient>
      </defs>
      <circle cx="64" cy="64" r="64" fill={`url(#backdrop-${variant})`} />
      <circle cx="64" cy="64" r="55" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />

      <path d="M14 128c2-25 20-40 50-40s48 15 50 40H14Z" fill={`url(#jacket-${variant})`} />
      {variant === "hedgehog" && (
        <path
          d="m30 53-13-5 10-10-7-12 16 4 4-15 13 11 11-14 10 14 16-8-2 17 16 2-8 13 8 10-15 6Z"
          fill={appearance.spines}
        />
      )}
      {variant === "owl" && (
        <path
          d="M31 48 27 23l21 11 16-14 16 14 21-11-4 26Z"
          fill={`url(#fur-${variant})`}
        />
      )}

      {(variant === "hamster" || variant === "capybara") && (
        <g>
          <ellipse
            cx="41"
            cy={variant === "hamster" ? "38" : "43"}
            rx={variant === "hamster" ? "11" : "8"}
            ry={variant === "hamster" ? "12" : "7"}
            fill={`url(#fur-${variant})`}
          />
          <ellipse
            cx="87"
            cy={variant === "hamster" ? "38" : "43"}
            rx={variant === "hamster" ? "11" : "8"}
            ry={variant === "hamster" ? "12" : "7"}
            fill={`url(#fur-${variant})`}
          />
          <ellipse
            cx="41"
            cy={variant === "hamster" ? "39" : "43"}
            rx={variant === "hamster" ? "5" : "3"}
            ry={variant === "hamster" ? "6" : "2.5"}
            fill={appearance.innerEar}
          />
          <ellipse
            cx="87"
            cy={variant === "hamster" ? "39" : "43"}
            rx={variant === "hamster" ? "5" : "3"}
            ry={variant === "hamster" ? "6" : "2.5"}
            fill={appearance.innerEar}
          />
        </g>
      )}
      {variant === "hedgehog" && (
        <g>
          <circle cx="39" cy="48" r="8" fill={`url(#fur-${variant})`} />
          <circle cx="89" cy="48" r="8" fill={`url(#fur-${variant})`} />
          <circle cx="39" cy="48" r="3" fill={appearance.innerEar} />
          <circle cx="89" cy="48" r="3" fill={appearance.innerEar} />
        </g>
      )}

      <path
        d={
          variant === "capybara"
            ? "M29 56c0-20 14-31 35-31s35 11 35 31c0 22-14 37-35 37S29 78 29 56Z"
            : variant === "hedgehog"
              ? "M32 57c0-20 13-31 32-31s32 11 32 31c0 21-13 35-32 35S32 78 32 57Z"
              : "M29 57c0-21 14-33 35-33s35 12 35 33c0 21-14 36-35 36S29 78 29 57Z"
        }
        fill={`url(#fur-${variant})`}
      />

      {variant === "hamster" && (
        <g fill={appearance.furShade} opacity="0.18">
          <ellipse cx="39" cy="67" rx="12" ry="10" />
          <ellipse cx="89" cy="67" rx="12" ry="10" />
        </g>
      )}
      {variant === "capybara" && (
        <ellipse cx="64" cy="67" rx="19" ry="13" fill={appearance.muzzle} />
      )}
      {(variant === "hamster" || variant === "hedgehog") && (
        <ellipse
          cx="64"
          cy="66"
          rx={variant === "hamster" ? "9" : "12"}
          ry={variant === "hamster" ? "6" : "7"}
          fill={appearance.muzzle}
          opacity="0.84"
        />
      )}
      {variant === "owl" && (
        <g fill="#F4F0E8" opacity="0.82">
          <ellipse cx="50" cy="55" rx="17" ry="20" />
          <ellipse cx="78" cy="55" rx="17" ry="20" />
        </g>
      )}

      {variant === "hamster" && (
        <path d="M54 31c4-5 9-5 13 0-2 4-9 5-13 0Z" fill={appearance.furShade} opacity="0.55" />
      )}

      <ellipse cx="43" cy="68" rx="6" ry="3.5" fill={appearance.cheek} opacity="0.5" />
      <ellipse cx="85" cy="68" rx="6" ry="3.5" fill={appearance.cheek} opacity="0.5" />
      <g>
        <ellipse cx="51" cy="52" rx="5" ry="4" fill="#FFF9F0" />
        <circle cx="52" cy="52" r="2.3" fill="#40352F" />
        <circle cx="52.8" cy="51.2" r="0.75" fill="#FFFFFF" />
      </g>
      <g>
        <ellipse cx="77" cy="52" rx="5" ry="4" fill="#FFF9F0" />
        <circle cx="76" cy="52" r="2.3" fill="#40352F" />
        <circle cx="76.8" cy="51.2" r="0.75" fill="#FFFFFF" />
      </g>
      {variant === "owl" ? (
        <path d="m61 62 3 4 3-4-3-3-3 3Z" fill={appearance.accent} />
      ) : variant === "capybara" ? (
        <ellipse cx="64" cy="65" rx="5" ry="3.4" fill={appearance.furShade} />
      ) : (
        <path d="M61 63c1-3 5-3 6 0l-3 3-3-3Z" fill={appearance.innerEar} />
      )}
      {speaking ? (
        <g className="interviewer-mouth-talking">
          <path d="M58 69c3-4 9-4 12 0-1 5-11 6-12 0Z" fill="#754B49" />
          <path d="M60 68.5c2.5-1 5.5-1 8 0" fill="none" stroke="#FFF1E8" strokeLinecap="round" strokeWidth="1.3" />
        </g>
      ) : (
        <path d="M59 69c3 2.5 7 2.5 10 0" fill="none" stroke="#754B49" strokeLinecap="round" strokeWidth="2" />
      )}

      <path d="m45 89 19 14 19-14-7-9H52l-7 9Z" fill={appearance.shirt} />
      <path d="m59 87 5 6 5-6-2-5h-6l-2 5Z" fill={appearance.accent} />
      <path d="m62 92 2 2 2-2-1 14h-2l-1-14Z" fill={appearance.accent} />
      <path d="m45 89 19 14-8 8-14-18 3-4ZM83 89l-19 14 8 8 14-18-3-4Z" fill={appearance.jacketShade} opacity="0.72" />
      <path d="M18 128c2-17 9-28 22-35l13 35H18ZM110 128c-2-17-9-28-22-35l-13 35h35Z" fill={`url(#jacket-${variant})`} />
    </svg>
  );
}

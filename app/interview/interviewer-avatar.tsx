type InterviewerAvatarProps = {
  speaking: boolean;
  listening: boolean;
};

export default function InterviewerAvatar({ speaking, listening }: InterviewerAvatarProps) {
  const motionClass = speaking
    ? "interviewer-speaking"
    : listening
      ? "interviewer-listening"
      : "interviewer-idle";

  return (
    <svg viewBox="0 0 96 96" className={`h-full w-full ${motionClass}`} aria-hidden="true">
      <circle cx="48" cy="48" r="48" fill="#F6EDE3" />
      <path d="M13 96c2-20 15-31 35-31s33 11 35 31H13Z" fill="#314765" />
      <path d="M39 54h18v13H39z" fill="#D9A17D" />
      <path d="M26 43c-4-1-6 2-5 6 1 4 3 6 6 6M70 43c4-1 6 2 5 6-1 4-3 6-6 6" fill="#E8B994" />
      <path d="M26 40c0-17 9-27 22-27s22 10 22 27v7c0 15-9 24-22 24S26 62 26 47v-7Z" fill="#E8B994" />
      <path d="M26 42c-3-19 6-32 22-32 17 0 25 12 22 31-4-2-8-7-10-12-7 6-18 9-34 9v4Z" fill="#273447" />
      <path d="M31 38c2 2 4 3 7 3M58 41c3 0 5-1 7-3" fill="none" stroke="#273447" strokeLinecap="round" strokeWidth="2.5" />
      <circle className="interviewer-eye" cx="39" cy="47" r="1.8" fill="#332A27" />
      <circle className="interviewer-eye" cx="57" cy="47" r="1.8" fill="#332A27" />
      {speaking ? (
        <path
          className="interviewer-mouth-talking"
          d="M43 57c2-4 8-4 10 0-1 5-9 5-10 0Z"
          fill="#A65F51"
        />
      ) : (
        <path d="M43 58c3 2 7 2 10 0" fill="none" stroke="#A65F51" strokeLinecap="round" strokeWidth="2" />
      )}
      <path d="m36 68 12 13 12-13-5-5H41l-5 5Z" fill="#FFF9F2" />
      <path d="m45 77 3 4 3-4-1-9h-4l-1 9Z" fill="#D8794A" />
    </svg>
  );
}

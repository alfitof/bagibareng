/** "Bon" — the receipt mascot. Blinks, bobs, and gets a sweat drop when stressed. */
export default function Mascot({
  size = 120,
  mood = "happy",
  className = "",
  line,
}: {
  size?: number;
  mood?: "happy" | "thinking" | "shook" | "party";
  className?: string;
  /** colour of the arms + paper outline; pass a light one on dark backgrounds */
  line?: string;
}) {
  const ink = "#231c18";
  const edge = line ?? ink;
  return (
    <svg
      viewBox="0 0 120 140"
      width={size}
      height={(size * 140) / 120}
      className={`animate-bob ${className}`}
      aria-hidden
    >
      {/* shadow */}
      <ellipse cx="60" cy="134" rx="30" ry="4" fill={edge} opacity=".12" />
      {/* arms */}
      <g stroke={edge} strokeWidth="4" strokeLinecap="round" fill="none">
        {mood === "party" || mood === "happy" ? (
          <>
            <path d="M24 70 C12 62 10 50 14 40" className="origin-[24px_70px] animate-wave" />
            <path d="M96 70 C108 66 112 58 110 50" />
          </>
        ) : mood === "shook" ? (
          <>
            <path d="M24 64 C14 56 14 44 22 38" />
            <path d="M96 64 C106 56 106 44 98 38" />
          </>
        ) : (
          <>
            <path d="M24 72 C14 78 14 88 22 92" />
            <path d="M96 70 C104 62 96 54 88 58" />
          </>
        )}
      </g>
      {/* paper */}
      <path
        d="M26 14 Q26 8 32 8 L88 8 Q94 8 94 14 L94 118 L87 112 L80 118 L73 112 L66 118 L60 112 L53 118 L46 112 L39 118 L33 112 L26 118 Z"
        fill="#FFFDF8"
        stroke={edge}
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      {/* receipt lines */}
      <g stroke={ink} strokeWidth="3" strokeLinecap="round" opacity=".18">
        <path d="M38 84 h30 M38 94 h22 M74 84 h8 M70 94 h12" />
      </g>
      <path d="M38 104 h44" stroke="#E5582E" strokeWidth="3.4" strokeLinecap="round" />
      {/* face */}
      <g className="origin-[60px_44px] animate-blink">
        {mood === "happy" || mood === "party" ? (
          <g stroke={ink} strokeWidth="3.8" strokeLinecap="round" fill="none">
            <path d="M42 46 q6 -8 12 0" />
            <path d="M66 46 q6 -8 12 0" />
          </g>
        ) : mood === "shook" ? (
          <g fill={ink}>
            <circle cx="48" cy="44" r="6" />
            <circle cx="72" cy="44" r="6" />
            <circle cx="50" cy="42" r="2.2" fill="#fff" />
            <circle cx="74" cy="42" r="2.2" fill="#fff" />
          </g>
        ) : (
          <g fill={ink}>
            <circle cx="48" cy="45" r="4.4" />
            <circle cx="72" cy="45" r="4.4" />
            <circle cx="49.5" cy="43.5" r="1.5" fill="#fff" />
            <circle cx="73.5" cy="43.5" r="1.5" fill="#fff" />
          </g>
        )}
      </g>
      <ellipse cx="40" cy="56" rx="6" ry="3.6" fill="#FF6F91" opacity=".5" />
      <ellipse cx="80" cy="56" rx="6" ry="3.6" fill="#FF6F91" opacity=".5" />
      {mood === "shook" ? (
        <ellipse cx="60" cy="62" rx="5" ry="6" fill={ink} />
      ) : mood === "thinking" ? (
        <path d="M53 61 q7 -3 14 1" stroke={ink} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      ) : (
        <g>
          <path d="M50 57 h20 q0 13 -10 13 q-10 0 -10 -13 z" fill={ink} />
          <path d="M54 66 q6 -4 12 0 q-6 4 -12 0z" fill="#FF6F91" />
        </g>
      )}
      {mood === "shook" && <path d="M96 22 q5 8 0 12 q-5 -4 0 -12z" fill="#7cc8ff" />}
      {mood === "party" && (
        <g>
          <path d="M60 -4 L48 12 L72 12 Z" fill="#FFD23F" stroke={ink} strokeWidth="3" strokeLinejoin="round" transform="rotate(-12 60 8)" />
          <circle cx="57" cy="-4" r="4" fill="#FF5FA2" stroke={ink} strokeWidth="2.4" />
        </g>
      )}
      {mood === "thinking" && (
        <g fill="#E5582E">
          <path className="animate-twinkle" d="M104 18 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4z" />
          <path className="animate-twinkle [animation-delay:.5s]" d="M14 24 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" />
        </g>
      )}
    </svg>
  );
}

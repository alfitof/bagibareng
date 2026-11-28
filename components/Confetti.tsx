"use client";

import { useState } from "react";

const COLORS = ["#FF6A3D", "#FFD23F", "#36C98E", "#5B8CFF", "#FF5FA2", "#B36BFF"];

/** One-shot CSS confetti burst. Remount (change `key`) to fire again. */
export default function Confetti({ count = 70 }: { count?: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.5,
      dur: 1.8 + Math.random() * 1.6,
      drift: (Math.random() - 0.5) * 160,
      spin: (Math.random() - 0.5) * 1080,
      w: 6 + Math.random() * 6,
      h: Math.random() < 0.3 ? 6 + Math.random() * 6 : 10 + Math.random() * 8,
      round: Math.random() < 0.3,
      color: COLORS[i % COLORS.length],
    })),
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute -top-5 block animate-confetti"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.h,
              background: p.color,
              borderRadius: p.round ? "50%" : 2,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.dur}s`,
              "--drift": `${p.drift}px`,
              "--spin": `${p.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

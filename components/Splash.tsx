"use client";

import { useEffect, useState } from "react";
import Mascot from "./Mascot";
import Buddy from "./Buddy";
import { PERSON_COLORS } from "@/lib/format";

/** splash length, counted from page load (the CSS animation starts with the HTML) */
const SHOW_MS = 2450;
const LEAVE_MS = 450;
const RING = 6;
/** buddy orbit radius, px */
const ORBIT = 132;

/**
 * Launch splash, on every app launch / reload, always played to the end (tap to skip).
 * Its first frame matches the static iOS launch images (public/splash/*,
 * scripts/splash.mjs): the home screen's cream, Bon at the same spot — so the native
 * launch screen hands over without a visible jump. The glow, orbit and buddies fade in.
 *
 * The splash is in the prerendered HTML, so its CSS animation starts before React
 * hydrates. Timers therefore count from page load (performance.now()), not from
 * hydration — otherwise a slow hydrate would cut it short or leave it hanging.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<"show" | "out" | "gone">("show");

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = reduce ? 500 : SHOW_MS;
    const left = Math.max(0, show - performance.now());
    const t1 = setTimeout(() => setPhase("out"), left);
    const t2 = setTimeout(() => {
      setPhase("gone");
      onDone();
    }, left + LEAVE_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === "gone") return null;

  const skip = () => {
    if (phase !== "show") return;
    setPhase("out");
    setTimeout(() => {
      setPhase("gone");
      onDone();
    }, LEAVE_MS);
  };

  return (
    <div
      onClick={skip}
      aria-hidden
      className={`splash fixed inset-0 z-[100] overflow-hidden select-none ${phase === "out" ? "splash-out" : ""}`}
    >
      {/* same glows as the home screen */}
      <div className="splash-fade absolute inset-0">
<div className="absolute -top-32 -right-28 h-[24rem] w-[24rem] rounded-full bg-[#FFB896] opacity-60 blur-[80px]" />
        <div className="absolute top-[38%] -left-36 h-[22rem] w-[22rem] rounded-full bg-[#FFD98A] opacity-50 blur-[90px]" />
        <div className="absolute -bottom-32 right-[-10%] h-[22rem] w-[22rem] rounded-full bg-[#CDBDF5] opacity-45 blur-[90px]" />
      </div>

      {/* everything that leaves at the end — the background stays, so home fades in on it */}
      <div className="splash-fg absolute inset-0">
        {/* stage centred on Bon */}
        <div className="absolute top-[42%] left-1/2">
          <div className="splash-halo absolute top-0 left-0 h-[300px] w-[300px] rounded-full bg-[radial-gradient(circle,rgb(229_88_46/0.22),transparent_65%)]" />
          {/* the orbit the buddies sit on */}
          <div
            className="splash-orbit absolute top-0 left-0 rounded-full border border-dashed border-ink/15"
            style={{ width: ORBIT * 2, height: ORBIT * 2 }}
          />

          {Array.from({ length: RING }, (_, i) => {
            const a = (i / RING) * Math.PI * 2 - Math.PI / 2;
            return (
              <span
                key={i}
                className="splash-buddy absolute top-0 left-0"
                style={
                  {
                    "--x": `${Math.cos(a) * ORBIT}px`,
                    "--y": `${Math.sin(a) * ORBIT}px`,
                    animationDelay: `${380 + i * 70}ms`,
                  } as React.CSSProperties
                }
              >
                <span className="block animate-float" style={{ animationDelay: `${-i * 0.9}s` }}>
                  <span className="block rounded-full shadow-[0_8px_20px_-8px_rgb(23_20_15/0.35)]">
                    <Buddy
                      person={{ id: `splash${i}`, color: PERSON_COLORS[i], avatar: 7 + i * 53 }}
                      size={50}
                      ring="#ffffff"
                    />
                  </span>
                </span>
              </span>
            );
          })}

          {/* Bon — exactly where the iOS launch image puts him (scripts/splash.mjs) */}
          <div className="splash-bon absolute top-0 left-0">
            <Mascot size={150} mood="happy" className="animate-none!" />
          </div>
        </div>

        {/* wordmark */}
        <div className="absolute inset-x-0 top-[calc(42%+186px)] flex flex-col items-center px-6 text-center">
          <div className="splash-word font-display text-[52px] leading-none text-ink">
            Bagi<span className="text-brand italic">Bareng</span>
          </div>
          <div className="splash-tag mt-3 text-[13px] font-medium tracking-[0.02em] text-ink-soft">
            split the bill, not the friendship ✨
          </div>
        </div>
      </div>
    </div>
  );
}

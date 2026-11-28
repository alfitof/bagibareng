"use client";

import { useEffect, useState } from "react";
import Mascot from "./Mascot";
import Buddy from "./Buddy";
import { PERSON_COLORS } from "@/lib/format";

/** splash length, counted from page load (the CSS animation starts with the HTML) */
const SHOW_MS = 2450;
const LEAVE_MS = 450;
const WORD = ["B", "a", "g", "i", "B", "a", "r", "e", "n", "g"];
const RING = 6;
const PARTICLES = ["💸", "🧋", "🍜", "🍕", "✨", "🧾", "🍣", "💰"];

/**
 * Launch splash, on every app launch / reload, always played to the end (tap to skip).
 * Its first frame matches the static iOS launch images (public/splash/*,
 * scripts/splash.mjs): the home screen's cream, Bon at the same spot — so the native
 * launch screen hands over without a visible jump. The aurora, rays and the rest fade in.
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
      {/* same aurora + dot grid as the home screen */}
      <div className="splash-fade absolute inset-0">
        <div className="absolute -top-24 -left-20 h-80 w-80 animate-aurora rounded-full bg-[#FFB59A] opacity-50 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-72 w-72 animate-aurora rounded-full bg-[#FFE07A] opacity-40 blur-3xl [animation-delay:-6s]" />
        <div className="absolute -bottom-24 left-1/4 h-80 w-80 animate-aurora rounded-full bg-[#C9B5FF] opacity-40 blur-3xl [animation-delay:-12s]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(35_28_24/0.07)_1px,transparent_1px)] [background-size:18px_18px]" />
      </div>

      {/* everything that leaves at the end — the cream + aurora stay, so home fades in on the same background */}
      <div className="splash-fg absolute inset-0">
      {/* sunburst */}
      <div className="absolute top-[42%] left-1/2 h-[220vmax] w-[220vmax] -translate-x-1/2 -translate-y-1/2">
        <div className="splash-rays h-full w-full" />
      </div>
      <div className="splash-glow absolute top-[42%] left-1/2 h-[70vmin] w-[70vmin] rounded-full bg-[#FFD23F]/40 blur-3xl" />

      {/* stage centred on Bon */}
      <div className="absolute top-[42%] left-1/2">
        {/* flying particles */}
        {PARTICLES.map((e, i) => {
          const a = (i / PARTICLES.length) * Math.PI * 2 + 0.3;
          return (
            <span
              key={e + i}
              className="splash-particle absolute top-0 left-0 text-[30px]"
              style={
                {
                  "--x": `${Math.cos(a) * 260}px`,
                  "--y": `${Math.sin(a) * 300}px`,
                  "--r": `${(i % 2 ? 1 : -1) * (180 + i * 40)}deg`,
                  animationDelay: `${520 + i * 35}ms`,
                } as React.CSSProperties
              }
            >
              {e}
            </span>
          );
        })}

        {/* buddy ring */}
        {Array.from({ length: RING }, (_, i) => {
          const a = (i / RING) * Math.PI * 2 - Math.PI / 2;
          return (
            <span
              key={i}
              className="splash-buddy absolute top-0 left-0"
              style={
                {
                  "--x": `${Math.cos(a) * 128}px`,
                  "--y": `${Math.sin(a) * 148}px`,
                  animationDelay: `${430 + i * 70}ms`,
                } as React.CSSProperties
              }
            >
              <span className="block animate-float" style={{ animationDelay: `${-i * 0.7}s` }}>
                <Buddy
                  person={{ id: `splash${i}`, color: PERSON_COLORS[i], avatar: 7 + i * 53 }}
                  size={54}
                  ring="#231c18"
                />
              </span>
            </span>
          );
        })}

        {/* Bon — no Tailwind translate here: the keyframes own transform (incl. the -50% centring) */}
        <div className="splash-bon absolute top-0 left-0">
          <Mascot size={150} mood="happy" className="animate-none!" />
        </div>
      </div>

      {/* wordmark */}
      <div className="absolute inset-x-0 top-[calc(42%+196px)] flex flex-col items-center px-6">
        <div className="flex font-display text-[48px] leading-none font-extrabold tracking-tight">
          {WORD.map((ch, i) => (
            <span
              key={i}
              className="splash-letter inline-block"
              style={{
                animationDelay: `${900 + i * 55}ms`,
                color: i < 4 ? "#231c18" : "#FF6A3D",
              }}
            >
              {ch}
            </span>
          ))}
        </div>
        <div className="splash-tag mt-3 rounded-full border-2 border-ink bg-paper px-4 py-1.5 text-[14px] font-extrabold text-ink shadow-[3px_3px_0_var(--color-ink)]">
          split the bill, not the friendship ✨
        </div>
      </div>
      </div>
    </div>
  );
}

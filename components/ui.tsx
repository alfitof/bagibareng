"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { extendTailwindMerge } from "tailwind-merge";
import { num, parseMoney } from "@/lib/format";
import Buddy from "./Buddy";
import type { Person } from "@/lib/types";

/** join classes; later ones win on conflicts (className overrides on Button/Card) */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: ["cream", "paper", "ink", "ink-soft", "ink-faint", "line", "brand", "brand-deep", "brand-soft", "ok", "ok-soft", "warn", "warn-soft", "bad", "bad-soft", "peach", "butter", "sage", "lilac", "sky"],
    },
  },
});
const cx = (...c: (string | false | null | undefined)[]) =>
  twMerge(c.filter(Boolean).join(" "));
export { cx };

type BtnVariant = "brand" | "dark" | "soft" | "ghost" | "outline" | "danger";
/** pill buttons: soft depth, a light top edge, a gentle press */
const BTN: Record<BtnVariant, string> = {
  brand:
    "bg-[linear-gradient(180deg,#f06a3c,#dc4c22)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),var(--shadow-pop)]",
  dark: "bg-ink text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),var(--shadow-lift)]",
  soft: "bg-brand-soft text-brand-deep",
  ghost: "text-ink-soft active:bg-black/5",
  outline: "surface text-ink",
  danger: "bg-bad-soft text-bad",
};

export function Button({
  variant = "brand",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] transition-[transform,opacity,box-shadow] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35 disabled:shadow-none",
        size === "lg" && "h-14 px-6 text-[15.5px]",
        size === "md" && "h-12 px-5 text-[15px]",
        size === "sm" && "h-9 px-3.5 text-[13px]",
        BTN[variant],
        className,
      )}
    />
  );
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cx(
        "surface rounded-[22px]",
        className,
      )}
    />
  );
}

/** the person's buddy character */
export function Avatar({
  person,
  size = 36,
  className,
  ring,
}: {
  person: Pick<Person, "id" | "color" | "avatar">;
  size?: number;
  className?: string;
  ring?: string;
}) {
  return <Buddy person={person} size={size} className={className} ring={ring} />;
}

/** Bottom sheet. Closes on backdrop tap. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-end justify-center">
        <div
          className="absolute inset-0 animate-fade bg-ink/35 backdrop-blur-[3px]"
          onClick={onClose}
        />
        <div className="relative max-h-[88dvh] w-full max-w-[480px] animate-sheet overflow-y-auto overscroll-contain rounded-t-[30px] bg-paper px-5 pt-2.5 shadow-[0_-1px_0_rgb(23_20_15/0.04),0_-24px_60px_-20px_rgb(23_20_15/0.3)]">
          <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-ink/15" />
          {title && (
            <h3 className="mb-4 font-display text-[24px] leading-tight">{title}</h3>
          )}
          {children}
          {/* real element, not padding: padding at the end of a scroll box can get lost */}
          <div aria-hidden className="sheet-gap" />
        </div>
      </div>
    </Portal>
  );
}

/**
 * Renders into <body>, so `position: fixed` is always relative to the screen — never to
 * an animated/transformed ancestor (which would make overlays float mid-page).
 */
export function Portal({ children }: { children: React.ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

/** Rupiah input: shows 12.500 while typing, numeric keypad, returns a number. */
export function MoneyInput({
  value,
  onChange,
  allowNegative,
  className,
  autoFocus,
  placeholder = "0",
}: {
  value: number;
  onChange: (n: number) => void;
  allowNegative?: boolean;
  className?: string;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const fmt = (n: number) => (n ? (n < 0 ? "-" : "") + num(Math.abs(n)) : "");
  const [text, setText] = useState(fmt(value));
  const [focused, setFocused] = useState(false);
  // follow outside changes while the user isn't typing
  const shown = focused ? text : fmt(value);
  return (
    <div
      className={cx(
        "flex h-12 items-center gap-2 rounded-2xl border border-line bg-paper px-4 transition-[border-color,box-shadow] focus-within:border-ink/40 focus-within:shadow-[0_0_0_4px_rgb(23_20_15/0.06)]",
        className,
      )}
    >
      <span className="text-[15px] font-semibold text-ink-faint">Rp</span>
      <input
        inputMode={allowNegative ? "text" : "numeric"}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={shown}
        onFocus={() => {
          setText(fmt(value));
          setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          let n = parseMoney(e.target.value);
          if (!allowNegative) n = Math.abs(n);
          setText(e.target.value.trim() === "-" ? "-" : fmt(n));
          onChange(n);
        }}
        className="tnum min-w-0 flex-1 bg-transparent text-[16px] font-semibold outline-none"
      />
    </div>
  );
}

export function TextInput({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cx(
        "h-12 w-full rounded-2xl border border-line bg-paper px-4 text-[16px] outline-none transition-[border-color,box-shadow] placeholder:text-ink-faint focus:border-ink/40 focus:shadow-[0_0_0_4px_rgb(23_20_15/0.06)]",
        className,
      )}
    />
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  size = "md",
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  size?: "sm" | "md";
}) {
  const b = size === "sm" ? "h-8 w-8 text-[16px]" : "h-11 w-11 text-[20px]";
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-cream p-1">
      <button
        type="button"
        className={cx(
          b,
          "rounded-full bg-paper font-medium shadow-[0_1px_2px_rgb(23_20_15/0.08)] active:scale-90 disabled:opacity-30",
        )}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <span
        className={cx(
          "tnum min-w-8 text-center font-semibold",
          size === "sm" ? "text-[14px]" : "text-[17px]",
        )}
      >
        {value}
      </span>
      <button
        type="button"
        className={cx(
          b,
          "rounded-full bg-paper font-medium shadow-[0_1px_2px_rgb(23_20_15/0.08)] active:scale-90 disabled:opacity-30",
        )}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        +
      </button>
    </div>
  );
}

const STEPS = ["review", "people", "assign", "result"] as const;
const STEP_LABEL = ["Items", "Squad", "Split", "Results"];

/** Sticky header: back button, title, 4-dot progress */
export function TopBar({
  title,
  step,
  onBack,
  right,
  children,
}: {
  title: string;
  step?: (typeof STEPS)[number];
  onBack?: () => void;
  right?: React.ReactNode;
  /** extra sticky rows under the progress bar — they share the header's one backdrop,
   *  so there is no second frosted layer with its own edge */
  children?: React.ReactNode;
}) {
  const at = step ? STEPS.indexOf(step) : -1;
  return (
    <header className="pt-safe sticky top-0 z-30 isolate">
      <FadeBackdrop />
      <div className="flex h-14 items-center gap-3 px-4">
        {onBack ? (
          <button
            onClick={onBack}
            aria-label="Back"
            className="surface flex h-10 w-10 shrink-0 items-center justify-center rounded-full active:scale-95"
          >
            <Icon name="back" size={20} />
          </button>
        ) : (
          <span className="w-1" />
        )}
        <h1 className="flex-1 truncate font-display text-[22px] leading-none">
          {title}
        </h1>
        {right}
      </div>
      {at >= 0 && (
        <div className="flex gap-2 px-4 pb-3">
          {STEPS.map((s, i) => (
            <div key={s} className="flex-1">
              <div className="h-[3px] overflow-hidden rounded-full bg-ink/[0.07]">
                <div
                  className={cx(
                    "h-full rounded-full transition-all duration-500",
                    i < at && "w-full bg-ink",
                    i === at && "w-full bg-brand",
                    i > at && "w-0",
                  )}
                />
              </div>
              <div
                className={cx(
                  "mt-1.5 text-[10.5px] font-medium tracking-[0.08em] uppercase",
                  i === at ? "text-ink" : "text-ink-faint",
                )}
              >
                {STEP_LABEL[i]}
              </div>
            </div>
          ))}
        </div>
      )}
      {children}
    </header>
  );
}

/**
 * Frosted backdrop for sticky bars that fades out at the bottom, so there is no hard
 * edge cutting across the aurora background.
 */
export function FadeBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-0 -bottom-5 left-1/2 -z-10 w-screen -translate-x-1/2 bg-cream/92 backdrop-blur-xl backdrop-saturate-150 [mask-image:linear-gradient(to_bottom,#000_calc(100%-20px),transparent)]"
    />
  );
}

/** Fixed bottom action area (leaves room via the spacer it renders) */
export function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="h-36" />
      <Portal>
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-cream via-cream/95 to-cream/0 pt-8 pb-safe">
          <div className="pointer-events-auto mx-auto max-w-[480px] px-4 pr-5">{children}</div>
        </div>
      </Portal>
    </>
  );
}

const PATHS: Record<string, string> = {
  back: "M15 18l-6-6 6-6",
  plus: "M12 5v14M5 12h14",
  home: "M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z",
  camera:
    "M4 8.5A2.5 2.5 0 0 1 6.5 6h1.3l1.2-1.8A1.5 1.5 0 0 1 10.3 3.5h3.4a1.5 1.5 0 0 1 1.3.7L16.2 6h1.3A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5zM12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  image:
    "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 16l4.5-4.5 3 3L15 11l5 5M9 9.5a1 1 0 1 0 0-.01",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  trash: "M5 7h14M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  share:
    "M12 3v12M7.5 7.5L12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7",
  copy: "M9 9h10v10H9zM5 15V5h10",
  users:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6",
  sparkle:
    "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  alert: "M12 8v5M12 16.5v.01M10.3 4l-7.6 13.2A2 2 0 0 0 4.4 20h15.2a2 2 0 0 0 1.7-2.8L13.7 4a2 2 0 0 0-3.4 0z",
  text: "M5 6h14M5 10h14M5 14h9M5 18h6",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6",
  receipt:
    "M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9 8h6M9 12h6M9 16h3",
  split: "M12 3v18M5 8l-2 4 2 4M19 8l2 4-2 4",
};

export function Icon({
  name,
  size = 22,
  className,
  stroke = 2,
}: {
  name: keyof typeof PATHS | string;
  size?: number;
  className?: string;
  stroke?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

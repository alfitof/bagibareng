"use client";

import { useCallback, useState } from "react";
import { recognize, toJsonLines } from "@/lib/ocr";
import { ScanError, tidyWithAi, type ScanStage } from "@/lib/scan";
import { applyTidy, newBill, useStore } from "@/lib/store";
import Mascot from "./Mascot";
import { Button, Icon, Portal, cx } from "./ui";

interface ScanState {
  stage: ScanStage | null;
  progress: number | null;
  label: string;
  lineCount: number;
  error: string | null;
  needsToken: boolean;
  /** the AI found something off and ran a second pass */
  rechecked: boolean;
}
const IDLE: ScanState = {
  stage: null,
  progress: null,
  label: "",
  lineCount: 0,
  error: null,
  needsToken: false,
  rechecked: false,
};

/**
 * photo(s) → Tesseract on the phone → JSON lines → AI tidies (text only) → review.
 * `run({ text })` skips OCR (pasted text, or fixed OCR text being re-processed).
 */
export function useScan() {
  const { bill, token, startBill, update } = useStore();
  const [s, setS] = useState<ScanState>(IDLE);

  const run = useCallback(
    async (input: { files?: Blob[]; text?: string }) => {
      setS({ ...IDLE, stage: "ocr", label: "Warming up…" });
      try {
        let text = input.text ?? "";
        if (input.files?.length) {
          text = await recognize(input.files, (p) =>
            setS((x) => ({ ...x, label: p.label, progress: p.value })),
          );
        }
        setS((x) => ({ ...x, stage: "json", progress: null }));
        const lines = toJsonLines(text);
        if (!lines.some((l) => l.n.length))
          throw new ScanError(
            "Couldn't spot a single price 😭 Retake it closer with better lighting, or type it in.",
          );
        setS((x) => ({ ...x, lineCount: lines.length }));

        const result = await tidyWithAi(lines, token, (stage) =>
          setS((x) => ({
            ...x,
            stage,
            rechecked: x.rechecked || stage === "verify",
          })),
        );
        const base = bill && input.text !== undefined && !input.files ? bill : newBill();
        if (base === bill) update(applyTidy(base, result, text));
        else startBill({ ...applyTidy(base, result, text), step: "review" });
        setS(IDLE);
        return true;
      } catch (e) {
        const err = e as ScanError;
        setS((x) => ({
          ...x,
          error: err.message || "Something flopped. Try again?",
          needsToken: err.status === 401,
        }));
        return false;
      }
    },
    [bill, token, startBill, update],
  );

  return { state: s, run, reset: () => setS(IDLE) };
}

const STAGES: { key: ScanStage; title: string; sub: string }[] = [
  { key: "ocr", title: "Reading the receipt", sub: "Happens on your phone, the pic never leaves" },
  { key: "json", title: "Turning it into JSON", sub: "Lines & numbers, sorted" },
  { key: "tidy", title: "AI glow-up", sub: "Names, qty, tax, discounts" },
  { key: "verify", title: "Double-checking", sub: "Something looked off, fixing it" },
];
const ORDER: ScanStage[] = ["ocr", "json", "tidy", "verify", "done"];
const QUIPS: Partial<Record<ScanStage, string>> = {
  ocr: "squinting at tiny thermal print 👀",
  json: "making it make sense",
  tidy: "AI is cooking 🍳",
  verify: "counting every rupiah twice",
};

export function ScanOverlay({
  state,
  onClose,
  onRetry,
  onToken,
  onManual,
}: {
  state: ScanState;
  onClose: () => void;
  onRetry: () => void;
  onToken: () => void;
  onManual: () => void;
}) {
  if (!state.stage) return null;
  const at = ORDER.indexOf(state.stage);
  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex animate-fade items-end justify-center bg-ink/45 backdrop-blur-sm">
      <div className="w-full max-w-[480px] animate-sheet rounded-t-[32px] border-x-[2.5px] border-t-[2.5px] border-ink bg-paper px-5 pt-6">
        <div className="mb-4 flex items-center gap-4">
          <Mascot size={78} mood={state.error ? "shook" : "thinking"} />
          <div>
            <div className="font-display text-[23px] leading-tight font-extrabold">
              {state.error ? "Uh oh, that flopped" : "Cooking…"}
            </div>
            <div className="text-[13.5px] text-ink-soft">
              {state.error ? "Your previous stuff is safe, promise" : QUIPS[state.stage] ?? "almost there"}
            </div>
          </div>
        </div>

        <ol className="mb-5 space-y-1">
          {/* the recheck row only shows when the AI's first answer didn't add up */}
          {STAGES.filter((st) => st.key !== "verify" || state.rechecked).map((st) => {
            const i = ORDER.indexOf(st.key);
            const active = state.stage === st.key && !state.error;
            const failed = state.stage === st.key && !!state.error;
            return (
              <StageRow
                key={st.key}
                title={st.title}
                sub={
                  st.key === "ocr" && active
                    ? state.label
                    : st.key === "json" && state.lineCount
                      ? `${state.lineCount} lines found`
                      : st.sub
                }
                progress={st.key === "ocr" && active ? state.progress : null}
                state={failed ? "failed" : active ? "active" : at > i ? "done" : "todo"}
              />
            );
          })}
        </ol>

        {state.error && (
          <>
            <div className="mb-4 rounded-2xl border-2 border-bad/30 bg-bad-soft px-4 py-3 text-[14px] font-semibold text-bad">
              {state.error}
            </div>
            <div className="grid gap-2.5">
              {state.needsToken ? (
                <Button onClick={onToken}>Enter app token</Button>
              ) : (
                <Button onClick={onRetry}>
                  <Icon name="refresh" size={18} /> Run it back
                </Button>
              )}
              <Button variant="outline" onClick={onManual}>
                Type items in manually
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Nvm, close
              </Button>
            </div>
          </>
        )}
        <div aria-hidden className="sheet-gap" />
      </div>
    </div>
    </Portal>
  );
}

function StageRow({
  title,
  sub,
  state,
  progress,
}: {
  title: string;
  sub: string;
  state: "todo" | "active" | "done" | "failed";
  progress?: number | null;
}) {
  return (
    <li
      className={cx(
        "flex items-center gap-3 rounded-2xl px-2.5 py-2 transition",
        state === "active" && "bg-brand-soft",
      )}
    >
      <span
        className={cx(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-[13px] font-bold",
          state === "done" && "animate-jelly border-ink bg-ok text-white",
          state === "active" && "border-ink bg-brand text-white",
          state === "failed" && "border-ink bg-bad text-white",
          state === "todo" && "border-ink/15 bg-cream text-ink-faint",
        )}
      >
        {state === "done" ? (
          <Icon name="check" size={16} stroke={3} />
        ) : state === "active" ? (
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
        ) : state === "failed" ? (
          <Icon name="close" size={14} stroke={3} />
        ) : null}
      </span>
      <div className="min-w-0 flex-1">
        <div className={cx("text-[15px] font-bold", state === "todo" && "text-ink-faint")}>
          {title}
        </div>
        <div className="truncate text-[12.5px] text-ink-soft">{sub}</div>
        {progress != null && (
          <div className="mt-1.5 h-2 overflow-hidden rounded-full border border-ink/20 bg-paper">
            <div
              className="h-full rounded-full bg-brand transition-[width]"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        )}
      </div>
    </li>
  );
}

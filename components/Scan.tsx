"use client";

import { useCallback, useState } from "react";
import { recognize, toJsonLines } from "@/lib/ocr";
import { ScanError, tidyWithAi } from "@/lib/scan";
import { applyTidy, newBill, useStore } from "@/lib/store";
import ScanStage, { type StageState } from "./ScanStage";

const IDLE: StageState = {
  stage: null,
  progress: null,
  label: "",
  error: null,
  needsToken: false,
  rechecked: false,
  preview: null,
  previewText: null,
  items: 0,
};

/** how long Bon gets to celebrate "✓ N items found" before the review screen opens */
const CELEBRATE_MS = 2200;

/**
 * photo(s) → Tesseract on the phone → JSON lines → AI tidies (text only) → review.
 * `run({ text })` skips OCR (pasted text, or fixed OCR text being re-processed).
 */
export function useScan() {
  const { bill, token, startBill, update } = useStore();
  const [s, setS] = useState<StageState>(IDLE);

  const run = useCallback(
    async (input: { files?: Blob[]; text?: string }) => {
      const preview = input.files?.length ? URL.createObjectURL(input.files[0]) : null;
      setS({ ...IDLE, stage: "ocr", label: "Warming up…", preview, previewText: input.text ?? null });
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

        const result = await tidyWithAi(lines, token, (stage) =>
          setS((x) => ({
            ...x,
            stage: stage === "done" ? x.stage : stage,
            rechecked: x.rechecked || stage === "verify",
          })),
        );

        // let the receipt finish unravelling and Bon celebrate
        setS((x) => ({ ...x, stage: "done", items: result.items.length }));
        await new Promise((r) => setTimeout(r, CELEBRATE_MS));

        const base = bill && input.text !== undefined && !input.files ? bill : newBill();
        if (base === bill) update(applyTidy(base, result, text));
        else startBill({ ...applyTidy(base, result, text), step: "review" });
        if (preview) URL.revokeObjectURL(preview);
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

  const reset = useCallback(() => {
    setS((x) => {
      if (x.preview) URL.revokeObjectURL(x.preview);
      return IDLE;
    });
  }, []);

  return { state: s, run, reset };
}

/** full-screen scan animation (receipt → glowing fibres → 3D Bon) */
export function ScanOverlay(props: {
  state: StageState;
  onClose: () => void;
  onRetry: () => void;
  onToken: () => void;
  onManual: () => void;
}) {
  return <ScanStage {...props} />;
}

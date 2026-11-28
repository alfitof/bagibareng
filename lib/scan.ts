import type { OcrLine } from "./ocr";
import type { TidyResult } from "./types";

export type ScanStage = "ocr" | "json" | "tidy" | "verify" | "done";

export class ScanError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

/** POST the OCR JSON lines to /api/tidy and follow its NDJSON progress stream. */
export async function tidyWithAi(
  lines: OcrLine[],
  token: string,
  onStage: (s: ScanStage) => void,
): Promise<TidyResult> {
  onStage("tidy");
  let res: Response;
  try {
    res = await fetch("/api/tidy", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-BagiBareng-Token": token } : {}),
      },
      body: JSON.stringify({ lines }),
    });
  } catch {
    throw new ScanError("You're offline rn. The AI part needs internet.");
  }
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    throw new ScanError(j.error ?? `Server error ${res.status}`, res.status);
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.stage) onStage(msg.stage);
      if (msg.error) throw new ScanError(msg.error, msg.status ?? 500);
      if (msg.result) {
        onStage("done");
        return msg.result as TidyResult;
      }
    }
    if (done) break;
  }
  throw new ScanError("Lost the AI connection mid-way. Try again?");
}

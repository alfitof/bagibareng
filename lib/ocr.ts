/**
 * On-device OCR (Tesseract). The photo never leaves the phone: only the recognised
 * text — converted to compact JSON lines — is sent to the AI, which keeps tokens low.
 */
export interface OcrProgress {
  label: string;
  /** 0..1, or null when the stage has no measurable progress */
  value: number | null;
}

/** One printed receipt line plus the money-looking numbers found on it */
export interface OcrLine {
  t: string;
  n: number[];
}

const TARGET_WIDTH = 1700;

/**
 * Upscale/downscale to a width Tesseract reads well, grey it, then binarise with an
 * adaptive (Bradley) threshold so shadows and faded thermal paper don't wipe out text.
 */
async function preprocess(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(3, TARGET_WIDTH / bmp.width);
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const grey = new Float32Array(w * h);
  for (let i = 0, p = 0; p < grey.length; i += 4, p++)
    grey[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

  // integral image → mean of a window around every pixel in O(1)
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 1; y <= h; y++) {
    let row = 0;
    for (let x = 1; x <= w; x++) {
      row += grey[(y - 1) * w + (x - 1)];
      integral[y * (w + 1) + x] = integral[(y - 1) * (w + 1) + x] + row;
    }
  }
  const half = Math.max(8, Math.round(w / 32));
  const T = 0.13;
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(h, y + half + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(w, x + half + 1);
      const count = (x1 - x0) * (y1 - y0);
      const sum =
        integral[y1 * (w + 1) + x1] -
        integral[y0 * (w + 1) + x1] -
        integral[y1 * (w + 1) + x0] +
        integral[y0 * (w + 1) + x0];
      const p = y * w + x;
      const v = grey[p] * count < sum * (1 - T) ? 0 : 255;
      d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = v;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** OCR every photo (parts of one long receipt, in order) and join the text. */
export async function recognize(
  files: Blob[],
  onProgress: (p: OcrProgress) => void,
): Promise<string> {
  onProgress({ label: "Warming up the scanner…", value: null });
  const Tesseract = await import("tesseract.js");
  let current = 0;
  const worker = await Tesseract.createWorker(["ind", "eng"], 1, {
    logger: (m) => {
      if (m.status === "recognizing text")
        onProgress({
          label:
            files.length > 1
              ? `Reading pic ${current + 1}/${files.length}…`
              : "Reading the receipt…",
          value: (current + (m.progress ?? 0)) / files.length,
        });
      else if (m.status.includes("traineddata"))
        onProgress({ label: "Loading the brain (first time only)…", value: null });
    },
  });
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.SINGLE_COLUMN,
      preserve_interword_spaces: "1",
      user_defined_dpi: "300",
    });
    const texts: string[] = [];
    for (current = 0; current < files.length; current++) {
      onProgress({ label: "Enhancing the pic…", value: current / files.length });
      const canvas = await preprocess(files[current]);
      const { data } = await worker.recognize(canvas);
      texts.push(data.text);
    }
    return texts.join("\n");
  } finally {
    await worker.terminate();
  }
}

/**
 * "28.000", "28,000", "28.000,00", "Rp28000", "(5.000)", "-5.000" → Rupiah numbers.
 * Bare small numbers ("2x", "5%") are skipped; quantities stay readable in `t`.
 */
function moneyOf(line: string): number[] {
  const out: number[] = [];
  const re = /(\(|-\s?)?(?:rp\.?\s?)?(\d{1,3}(?:[.,]\d{3})+|\d{4,})(?:[.,]\d{2}(?!\d))?\)?/gi;
  for (const m of line.matchAll(re)) {
    const digits = m[2].replace(/[.,]/g, "");
    const v = Number(digits);
    if (!v || digits.length > 9) continue;
    out.push(m[1] ? -v : v);
  }
  return out;
}

/** OCR text → compact JSON lines for the AI (empty and junk lines dropped) */
export function toJsonLines(text: string): OcrLine[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 1 && /[a-z0-9]/i.test(l))
    .map((t) => ({ t, n: moneyOf(t) }));
}

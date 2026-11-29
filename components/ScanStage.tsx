"use client";

import { useEffect, useRef, useState } from "react";
import type { ScanStage as Stage } from "@/lib/scan";
import bonMeta from "@/public/bon3d/meta.json";
import { Button, Icon, Portal } from "./ui";

/**
 * Full-screen scan animation: the receipt photo unravels from the bottom into hundreds of
 * glowing fibres that funnel into the string 3D Bon (Blender, scripts/bon3d) is pulling.
 * How much of the receipt is "eaten" follows the real progress (OCR %, then AI stages).
 */

export interface StageState {
  stage: Stage | null;
  progress: number | null;
  label: string;
  error: string | null;
  needsToken: boolean;
  rechecked: boolean;
  preview: string | null;
  previewText: string | null;
  items: number;
}

const SPRITE_URL = "/bon3d/bon.webp";
let spriteImg: HTMLImageElement | null = null;
/** start downloading Bon early (called from the home screen) */
export function preloadBon() {
  if (typeof window === "undefined" || spriteImg) return;
  spriteImg = new Image();
  spriteImg.decoding = "async";
  spriteImg.src = SPRITE_URL;
}

const LABEL: Record<Stage, string> = {
  ocr: "Reading the receipt",
  json: "Turning it into JSON",
  tidy: "AI glow-up",
  verify: "Double-checking the math",
  done: "",
};

export default function ScanStage({
  state,
  onClose,
  onRetry,
  onToken,
  onManual,
}: {
  state: StageState;
  onClose: () => void;
  onRetry: () => void;
  onToken: () => void;
  onManual: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef(state);
  // the canvas loop reads the latest state without re-subscribing
  useEffect(() => {
    live.current = state;
  });
  const [secs, setSecs] = useState(0);
  const stageStart = useRef({ stage: state.stage, at: 0 });

  // per-stage timer for the pill ("AI glow-up 4s")
  useEffect(() => {
    stageStart.current = { stage: state.stage, at: performance.now() };
    const tick = () => setSecs(Math.floor((performance.now() - stageStart.current.at) / 1000));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [state.stage]);

  const open = state.stage !== null;
  useEffect(() => {
    if (!open) return;
    return runScene(canvasRef.current!, live, stageStart);
  }, [open]);

  if (!open) return null;
  const done = state.stage === "done";
  const pct = state.stage === "ocr" && state.progress != null ? ` ${Math.round(state.progress * 100)}%` : "";

  return (
    <Portal>
      <div className="fixed inset-0 z-50 animate-fade bg-[#07060b]/95 backdrop-blur-lg">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+28px)]">
          {state.error ? (
            <div className="w-full max-w-[420px] animate-rise rounded-[26px] border border-white/15 bg-white/10 p-4 text-white backdrop-blur-xl">
              <div className="mb-1 font-display text-[19px] font-extrabold">Uh oh, that flopped 😵</div>
              <p className="mb-4 text-[14px] text-white/75">{state.error}</p>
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
                <button className="h-11 text-[14px] font-bold text-white/70" onClick={onClose}>
                  Nvm, close
                </button>
              </div>
            </div>
          ) : (
            <div
              key={done ? "done" : "busy"}
              className={`flex animate-pop items-center gap-2.5 rounded-full border px-5 py-3 text-[14.5px] font-bold text-white backdrop-blur-xl ${
                done
                  ? "border-[#7CF0B5]/60 bg-[#1F9D61]/35 shadow-[0_0_28px_rgba(124,240,181,0.45)]"
                  : "border-white/25 bg-white/[0.08] shadow-[0_0_26px_rgba(255,255,255,0.18)]"
              }`}
            >
              {done ? (
                <>
                  <Icon name="check" size={18} stroke={3} className="text-[#7CF0B5]" />
                  {state.items} item{state.items === 1 ? "" : "s"} found ✨
                </>
              ) : (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/90 border-t-transparent" />
                  {LABEL[state.stage!]}
                  {pct}
                  <span className="tnum font-semibold text-white/50">{secs}s</span>
                </>
              )}
            </div>
          )}
          {!state.error && !done && (
            <div className="text-[12px] font-semibold text-white/40">
              {state.stage === "ocr" ? "the pic never leaves your phone" : "hang tight, counting every rupiah"}
            </div>
          )}
        </div>
      </div>
    </Portal>
  );
}

/* ───────────────────────── canvas scene ───────────────────────── */

interface Fiber {
  u: number;
  phase: number;
  speed: number;
  wobble: number;
  spark: boolean;
}

type Live = React.RefObject<StageState>;

function runScene(
  canvas: HTMLCanvasElement,
  live: Live,
  stageStart: React.RefObject<{ stage: Stage | null; at: number }>,
) {
  const ctx = canvas.getContext("2d")!;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0,
    H = 0,
    dpr = 1;
  const resize = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  };
  resize();
  window.addEventListener("resize", resize);

  preloadBon();
  const sprite = spriteImg!;

  // the receipt: the user's photo, or a paper rendered from pasted text
  const receipt: ReceiptSrc = makeReceiptSource(live.current!);
  let colors: Uint8ClampedArray | null = null;
  let cw = 0,
    ch = 0;
  const sample = (r: ReceiptSrc) => {
    if (!r.w) return;
    cw = 64;
    ch = Math.max(8, Math.round((64 * r.h) / r.w));
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(r.source, 0, 0, cw, ch);
    try {
      colors = x.getImageData(0, 0, cw, ch).data;
    } catch {
      colors = null;
    }
  };
  receipt.ready.then(() => sample(receipt));

  const N = reduce ? 80 : W < 420 ? 300 : 360;
  const fibers: Fiber[] = Array.from({ length: N }, (_, i) => ({
    u: (i + Math.random()) / N,
    phase: Math.random(),
    speed: 0.35 + Math.random() * 0.55,
    wobble: Math.random() * Math.PI * 2,
    spark: Math.random() < 0.42,
  }));
  const bits: { x: number; y: number; vy: number; life: number; c: string }[] = [];

  let shown = 0; // displayed progress (eased)
  let cheerAt = 0;
  let fade = 0; // fibres fading out after done
  let last = performance.now();
  let raf = 0;

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const s = live.current!;
    const t = now / 1000;
    const st = (now - stageStart.current!.at) / 1000;

    // ── progress target per stage
    let target = shown;
    switch (s.stage) {
      case "ocr":
        target = s.progress != null ? 0.04 + 0.4 * s.progress : 0.02 + 0.05 * (1 - Math.exp(-st / 2));
        break;
      case "json":
        target = 0.46;
        break;
      case "tidy":
        target = 0.48 + 0.42 * (1 - Math.exp(-st / 5));
        break;
      case "verify":
        target = 0.9 + 0.07 * (1 - Math.exp(-st / 3));
        break;
      case "done":
        target = 1;
        break;
    }
    if (!s.error) shown += (target - shown) * Math.min(1, dt * (s.stage === "done" ? 5 : 2.5));
    const doneish = s.stage === "done" && shown > 0.985;
    if (doneish && !cheerAt) cheerAt = now;
    if (doneish) fade = Math.min(1, fade + dt * 2.2);
    const errFade = s.error ? 0.35 : 1;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // ── layout
    const safeTop = 24;
    const pillTop = H - 110;
    const sw = Math.min(W * 0.66, 270);
    const sc = sw / bonMeta.w;
    const sh = bonMeta.h * sc;
    const sx = W / 2 - sw / 2;
    const sy = pillTop - sh + 18;
    const C = { x: sx + 144 * sc, y: sy + 26 * sc };

    const layout = (r: ReceiptSrc) => {
      const iw = r.w || 3,
        ih = r.h || 4;
      const maxW = Math.min(W * 0.7, 280);
      const maxH = Math.max(140, (C.y - safeTop - 40) * 0.6);
      let rw = maxW,
        rh = (maxW * ih) / iw;
      if (rh > maxH) {
        rh = maxH;
        rw = (maxH * iw) / ih;
      }
      const rx = W / 2,
        ry = safeTop + 40; // top centre
      const tilt = -0.06;
      const cosT = Math.cos(tilt),
        sinT = Math.sin(tilt);
      // receipt (u,v ∈ [0,1]) → screen: narrower at the top (leaning back), slightly rotated
      return (u: number, v: number) => {
        const scale = 0.84 + 0.16 * v;
        const lx = (u - 0.5) * rw * scale;
        const ly = v * rh;
        return { x: rx + lx * cosT - ly * sinT, y: ry + lx * sinT + ly * cosT };
      };
    };
    const map = layout(receipt);
    const cut = Math.max(0, 1 - shown); // part of the receipt still left (from the top)

    if (receipt.loaded) drawReceipt(ctx, receipt, map, cut, errFade);

    const colorAt = (u: number, v: number) => {
      if (!colors) return [235, 235, 235];
      const x = Math.min(cw - 1, Math.max(0, Math.floor(u * cw)));
      const y = Math.min(ch - 1, Math.max(0, Math.floor(v * ch)));
      const i = (y * cw + x) * 4;
      return [colors[i], colors[i + 1], colors[i + 2]];
    };

    ctx.globalCompositeOperation = "lighter";
    const fiberAlpha = (1 - fade) * errFade;

    // ── disintegrating edge: glitchy bits at the cut line, some falling
    if (cut > 0.002 && fiberAlpha > 0) {
      const edge = 70;
      for (let k = 0; k < edge; k++) {
        const u = (k + Math.random()) / edge;
        const v = cut + (Math.random() - 0.3) * 0.03;
        const p = map(u, Math.min(cut, v));
        const [r, g, b] = colorAt(u, Math.min(0.999, cut));
        ctx.fillStyle = `rgba(${Math.min(255, r + 40)},${Math.min(255, g + 40)},${Math.min(255, b + 60)},${0.25 + Math.random() * 0.5})`;
        ctx.fillRect(p.x, p.y + Math.random() * 6, 1 + Math.random() * 2.5, 1 + Math.random() * 7);
      }
      if (!reduce && bits.length < 90 && s.stage && !s.error) {
        for (let k = 0; k < 3; k++) {
          const u = Math.random();
          const p = map(u, cut);
          const [r, g, b] = colorAt(u, Math.min(0.999, cut));
          bits.push({ x: p.x, y: p.y, vy: 20 + Math.random() * 50, life: 1, c: `${r},${g},${b}` });
        }
      }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.y += b.vy * dt;
      b.x += (C.x - b.x) * dt * 0.6;
      b.life -= dt * 1.4;
      if (b.life <= 0) {
        bits.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(${b.c},${b.life * 0.7 * fiberAlpha})`;
      ctx.fillRect(b.x, b.y, 1.5, 3);
    }

    // ── fibres: cut line → funnel → C
    if (fiberAlpha > 0.01) {
      ctx.lineWidth = 0.9;
      for (const f of fibers) {
        const o = map(f.u, cut);
        const d = C.y - o.y;
        const wob = reduce ? 0 : Math.sin(t * 1.7 + f.wobble) * 5;
        const p1x = o.x + wob,
          p1y = o.y + d * 0.42;
        const p2x = C.x + (o.x - C.x) * 0.1,
          p2y = C.y - d * 0.22;
        const [r, g, b] = colorAt(f.u, Math.min(0.999, cut));
        const lum = (r + g + b) / 765;
        const hue = (f.u * 320 + t * 35) % 360;
        const light = 62 + lum * 30;
        ctx.strokeStyle = `hsla(${hue},${85 - lum * 30}%,${light}%,${(0.17 + 0.14 * (1 - lum)) * fiberAlpha})`;
        ctx.beginPath();
        ctx.moveTo(o.x, o.y);
        ctx.bezierCurveTo(p1x, p1y, p2x, p2y, C.x, C.y);
        ctx.stroke();
        // chromatic fringe on some fibres (the prism look)
        if (f.spark && !reduce) {
          ctx.strokeStyle = `hsla(${(hue + 150) % 360},95%,65%,${0.1 * fiberAlpha})`;
          ctx.beginPath();
          ctx.moveTo(o.x + 1.2, o.y);
          ctx.bezierCurveTo(p1x + 1.6, p1y, p2x + 0.8, p2y, C.x, C.y);
          ctx.stroke();
        }

        // data spark travelling down the fibre
        if (f.spark && !reduce && !s.error) {
          const k = (t * f.speed + f.phase) % 1;
          const q = bez(o.x, o.y, p1x, p1y, p2x, p2y, C.x, C.y, k);
          const q2 = bez(o.x, o.y, p1x, p1y, p2x, p2y, C.x, C.y, Math.max(0, k - 0.035));
          ctx.strokeStyle = `hsla(${hue},95%,85%,${0.85 * fiberAlpha})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(q2.x, q2.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
          ctx.lineWidth = 0.9;
        }
      }
    }

    // ── glow where the fibres meet
    const pulse = 1 + Math.sin(t * 5) * 0.12;
    const glowA = (doneish ? 1 - fade : 1) * errFade;
    if (glowA > 0.01) {
      const g = ctx.createRadialGradient(C.x, C.y, 0, C.x, C.y, 34 * pulse);
      g.addColorStop(0, `rgba(255,255,255,${0.95 * glowA})`);
      g.addColorStop(0.25, `rgba(255,230,180,${0.55 * glowA})`);
      g.addColorStop(1, "rgba(255,140,90,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(C.x, C.y, 34 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── Bon (sprite) + the string he pulls
    const cheering = cheerAt > 0;
    let idx: number;
    let hands: number[][] | null = null;
    if (cheering) {
      const k = Math.min(bonMeta.cheer.count - 1, Math.floor(((now - cheerAt) / 1000) * bonMeta.fps));
      idx = bonMeta.cheer.start + k;
    } else {
      const fps = s.error ? 0 : s.stage === "ocr" ? bonMeta.fps * 0.8 : bonMeta.fps;
      const k = Math.floor(t * fps) % bonMeta.pull.count;
      idx = bonMeta.pull.start + k;
      hands = bonMeta.pull.hands[k];
    }

    if (hands && glowA > 0.01) {
      const [h1, h2] = hands.map(([x, y]) => ({ x: sx + x * sc, y: sy + y * sc }));
      const top = h1.y < h2.y ? h1 : h2;
      const low = h1.y < h2.y ? h2 : h1;
      ctx.strokeStyle = `rgba(255,236,200,${0.9 * glowA})`;
      ctx.lineWidth = 2;
      ctx.shadowColor = "rgba(255,200,140,0.9)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(C.x, C.y);
      ctx.lineTo(top.x, top.y);
      ctx.lineTo(low.x, low.y + 6);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.globalCompositeOperation = "source-over";
    // floor glow under Bon
    // a flat ellipse: the gradient is drawn in y-squashed space and the fill covers the
    // whole circle — the old smaller rect cut the glow off in hard straight edges
    const fr = sw * 0.5;
    ctx.save();
    ctx.translate(W / 2, sy + sh * 0.93);
    ctx.scale(1, 0.4);
    const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, fr);
    fg.addColorStop(0, cheering ? "rgba(124,240,181,0.35)" : "rgba(255,190,140,0.28)");
    fg.addColorStop(1, cheering ? "rgba(124,240,181,0)" : "rgba(255,190,140,0)");
    ctx.fillStyle = fg;
    ctx.fillRect(-fr, -fr, fr * 2, fr * 2);
    ctx.restore();

    if (sprite.complete && sprite.naturalWidth) {
      const col = idx % bonMeta.cols;
      const row = Math.floor(idx / bonMeta.cols);
      ctx.drawImage(sprite, col * bonMeta.w, row * bonMeta.h, bonMeta.w, bonMeta.h, sx, sy, sw, sh);
    }

    // celebration sparkles
    if (cheering && !reduce) {
      const e = (now - cheerAt) / 1000;
      if (e < 1.6) {
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          const r = 30 + e * 150;
          const x = W / 2 + Math.cos(a) * r;
          const y = sy + sh * 0.45 + Math.sin(a) * r * 0.8;
          ctx.fillStyle = `hsla(${(i * 40) % 360},95%,75%,${Math.max(0, 1 - e / 1.6)})`;
          ctx.beginPath();
          ctx.arc(x, y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
      }
    }

    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
  };
}

function bez(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, t: number) {
  const u = 1 - t;
  const a = u * u * u,
    b = 3 * u * u * t,
    c = 3 * u * t * t,
    d = t * t * t;
  return { x: a * x0 + b * x1 + c * x2 + d * x3, y: a * y0 + b * y1 + c * y2 + d * y3 };
}

interface ReceiptSrc {
  source: CanvasImageSource;
  w: number;
  h: number;
  loaded: boolean;
  ready: Promise<void>;
}

/** the receipt to unravel: the photo, or a paper slip drawn from the pasted text */
function makeReceiptSource(s: StageState): ReceiptSrc {
  if (s.preview) {
    const img = new Image();
    const out: ReceiptSrc = { source: img, w: 0, h: 0, loaded: false, ready: Promise.resolve() };
    out.ready = new Promise<void>((res) => {
      img.onload = () => {
        out.w = img.naturalWidth;
        out.h = img.naturalHeight;
        out.loaded = true;
        res();
      };
      img.onerror = () => res();
    });
    img.src = s.preview;
    return out;
  }
  const lines = (s.previewText || "BAGIBARENG\n\nItem          1x   25.000\nItem          2x   40.000\n\nTOTAL             65.000")
    .split(/\r?\n/)
    .slice(0, 34);
  const c = document.createElement("canvas");
  c.width = 300;
  c.height = Math.max(240, 40 + lines.length * 15);
  const x = c.getContext("2d")!;
  x.fillStyle = "#fbfaf4";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#2b2622";
  x.font = "12px ui-monospace, Menlo, Consolas, monospace";
  lines.forEach((l, i) => x.fillText(l.slice(0, 40), 16, 28 + i * 15));
  return { source: c, w: c.width, h: c.height, loaded: true, ready: Promise.resolve() };
}

/** the receipt in perspective strips, down to the cut line */
function drawReceipt(
  ctx: CanvasRenderingContext2D,
  r: ReceiptSrc,
  map: (u: number, v: number) => { x: number; y: number },
  cut: number,
  alpha: number,
) {
  if (cut <= 0.002 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const rows = 44;
  for (let i = 0; i < rows; i++) {
    const v0 = i / rows;
    if (v0 >= cut) break;
    const v1 = Math.min(cut, (i + 1) / rows);
    const a = map(0, v0),
      b = map(1, v0),
      c2 = map(0, v1);
    const dw = Math.hypot(b.x - a.x, b.y - a.y);
    const dh = Math.hypot(c2.x - a.x, c2.y - a.y) + 0.6;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    ctx.drawImage(r.source, 0, v0 * r.h, r.w, (v1 - v0) * r.h, 0, 0, dw, dh);
    ctx.restore();
  }
  ctx.restore();
}

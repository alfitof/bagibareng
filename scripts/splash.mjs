/**
 * iOS launch images → public/splash/   (npm run splash)
 *
 * iOS shows these while a home-screen PWA boots (otherwise: a blank white screen).
 * Each one equals the first frame of the in-app splash (components/Splash.tsx):
 * cream background, Bon 150pt wide centred at 42% height — so the hand-over is seamless.
 * The device list also feeds app/layout.tsx (via lib/splash-devices.json).
 */
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const devices = JSON.parse(readFileSync(join(root, "lib", "splash-devices.json"), "utf8"));
mkdirSync(join(root, "public", "splash"), { recursive: true });

const INK = "#231c18";
// Bon, "happy" pose — same drawing as components/Mascot.tsx (viewBox 120×140)
const bon = `
  <ellipse cx="60" cy="134" rx="30" ry="4" fill="${INK}" opacity=".12"/>
  <g stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none">
    <path d="M24 70 C12 62 10 50 14 40"/><path d="M96 70 C108 66 112 58 110 50"/>
  </g>
  <path d="M26 14 Q26 8 32 8 L88 8 Q94 8 94 14 L94 118 L87 112 L80 118 L73 112 L66 118 L60 112 L53 118 L46 112 L39 118 L33 112 L26 118 Z"
    fill="#FFFDF8" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>
  <g stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".18"><path d="M38 84 h30 M38 94 h22 M74 84 h8 M70 94 h12"/></g>
  <path d="M38 104 h44" stroke="#FF6A3D" stroke-width="3.4" stroke-linecap="round"/>
  <g stroke="${INK}" stroke-width="3.8" stroke-linecap="round" fill="none"><path d="M42 46 q6 -8 12 0"/><path d="M66 46 q6 -8 12 0"/></g>
  <ellipse cx="40" cy="56" rx="6" ry="3.6" fill="#FF6F91" opacity=".5"/>
  <ellipse cx="80" cy="56" rx="6" ry="3.6" fill="#FF6F91" opacity=".5"/>
  <path d="M50 57 h20 q0 13 -10 13 q-10 0 -10 -13 z" fill="${INK}"/>
  <path d="M54 66 q6 -4 12 0 q-6 4 -12 0z" fill="#FF6F91"/>`;

for (const d of devices) {
  const W = d.w * d.dpr;
  const H = d.h * d.dpr;
  const bw = 150 * d.dpr;
  const bh = (150 * 140 * d.dpr) / 120;
  const cx = W / 2;
  const cy = H * 0.42;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#FBF6EE"/>
  <svg x="${cx - bw / 2}" y="${cy - bh / 2}" width="${bw}" height="${bh}" viewBox="0 0 120 140">${bon}</svg>
</svg>`;
  const file = `public/splash/${d.w}x${d.h}@${d.dpr}x.png`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(join(root, file));
  console.log("wrote " + file);
}

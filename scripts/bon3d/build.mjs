/**
 * Packs Blender's frames into one sprite sheet for the scan screen.
 *
 *   blender -b --factory-startup -P scripts/bon3d/bon.py -- .bon3d
 *   node scripts/bon3d/build.mjs .bon3d
 *
 * → public/bon3d/bon.webp (transparent, all frames in a grid) + public/bon3d/meta.json
 */
import sharp from "sharp";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const src = resolve(process.argv[2] ?? ".bon3d");
const meta = JSON.parse(readFileSync(join(src, "meta.json"), "utf8"));
const files = (prefix) =>
  readdirSync(join(src, "frames"))
    .filter((f) => f.startsWith(prefix + "_"))
    .sort()
    .map((f) => join(src, "frames", f));

const pull = files("pull");
const cheer = files("cheer");
const all = [...pull, ...cheer];
const { w, h } = meta;
const cols = 11;
const rows = Math.ceil(all.length / cols);

const tiles = await Promise.all(
  all.map((f, i) =>
    sharp(f)
      .resize(w, h)
      .png()
      .toBuffer()
      .then((input) => ({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h })),
  ),
);
const out = join(root, "public", "bon3d");
mkdirSync(out, { recursive: true });
await sharp({ create: { width: cols * w, height: rows * h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(tiles)
  .webp({ quality: 80, alphaQuality: 90, effort: 6 })
  .toFile(join(out, "bon.webp"));

writeFileSync(
  join(out, "meta.json"),
  JSON.stringify({
    w,
    h,
    cols,
    fps: meta.fps,
    pull: { start: 0, count: pull.length, hands: meta.pull },
    cheer: { start: pull.length, count: cheer.length, hands: meta.cheer },
  }),
);
console.log(`wrote public/bon3d/bon.webp (${all.length} frames, ${cols}×${rows}) + meta.json`);

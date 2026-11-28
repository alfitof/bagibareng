/**
 * App icons from scripts/icon.svg → public/   (npm run icons)
 *  - "any" icons + favicon keep the rounded corners (transparent outside)
 *  - Apple touch + maskable icons are full-bleed (iOS shows transparency as black,
 *    and both platforms cut their own shape)
 */
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const svg = readFileSync(join(here, "icon.svg"));
const out = (name) => join(here, "..", "public", name);
const EDGE = "#FF6E3A";

const square = (size) => sharp(svg, { density: 384 }).resize(size, size);
const fullBleed = (size) =>
  sharp(svg, { density: 384 })
    .resize(Math.round(size * 1.16), Math.round(size * 1.16))
    .extract({
      left: Math.round(size * 0.08),
      top: Math.round(size * 0.08),
      width: size,
      height: size,
    })
    .flatten({ background: EDGE });

const jobs = [
  ["pwa-64x64.png", square(64)],
  ["pwa-192x192.png", square(192)],
  ["pwa-512x512.png", square(512)],
  ["maskable-icon-512x512.png", fullBleed(512)],
  ["apple-touch-icon-180x180.png", fullBleed(180)],
];
for (const [name, img] of jobs) {
  await img.png({ compressionLevel: 9 }).toFile(out(name));
  console.log("wrote public/" + name);
}

// favicon.ico holding 16/32/48 PNGs (ICO can wrap PNG data directly)
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => square(s).png().toBuffer()));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + i * 16;
  header.writeUInt8(s, e);
  header.writeUInt8(s, e + 1);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(pngs[i].length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
writeFileSync(join(here, "..", "app", "favicon.ico"), Buffer.concat([header, ...pngs]));
console.log("wrote app/favicon.ico");

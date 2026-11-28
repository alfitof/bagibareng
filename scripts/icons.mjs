/**
 * App icons from scripts/icon-source.png → public/ + app/favicon.ico   (npm run icons)
 *
 * The source is a finished rounded-square icon with transparent corners, so:
 *  - "any" icons and the favicon keep its own rounded corners (transparent outside);
 *  - the Apple touch icon and the maskable icon fill the whole square with the artwork
 *    (iOS shows transparency as black, and both platforms cut their own shape anyway;
 *    their corner radius is larger than the artwork's, so its corners never show).
 */
import sharp from "sharp";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "icon-source.png");
const out = (name) => join(here, "..", "public", name);
/** fills any see-through pixels on the full-bleed icons: the artwork's own cream edge */
const EDGE = "#FCF6EE";

// crop to the artwork, then square it up
const trimmed = await sharp(src).trim({ threshold: 1 }).toBuffer();
const square = (size) =>
  sharp(trimmed).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
const fullBleed = (size) =>
  sharp(trimmed)
    .resize(Math.round(size * 1.1), Math.round(size * 1.1), { fit: "cover" }) // zoom past the rounded corners
    .resize(size, size, { fit: "cover" })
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

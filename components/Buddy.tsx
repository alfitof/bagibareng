/**
 * "Buddies": little mochi characters generated from a seed — eyes, mouth, blush and an
 * accessory are picked by a tiny PRNG, the body takes the person's colour. Pure inline
 * SVG: no network, works offline, and renders into the share image.
 */
import type { Person } from "@/lib/types";

function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** stable number from a string (old saved people have no avatar seed) */
export const seedOf = (s: string) =>
  [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

const tint = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amt);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
};

const INK = "#231c18";
/** avatar ring width, px */
const RING = 2.5;
const ACC = ["#FFD23F", "#FF5FA2", "#5B8CFF", "#36C98E", "#FF7A59", "#B36BFF", "#ffffff"];

export const EYES = 7;
export const MOUTHS = 6;
export const HATS = 11;

export default function Buddy({
  person,
  size = 40,
  className,
  ring,
}: {
  person: Pick<Person, "id" | "color"> & { avatar?: number };
  size?: number;
  className?: string;
  ring?: string;
}) {
  const seed = person.avatar ?? seedOf(person.id);
  const r = rng(seed);
  const eye = Math.floor(r() * EYES);
  const mouth = Math.floor(r() * MOUTHS);
  const hat = Math.floor(r() * HATS);
  const blush = r() < 0.75;
  let acc = ACC[Math.floor(r() * ACC.length)];
  if (acc.toLowerCase() === person.color.toLowerCase()) acc = "#FFD23F";
  const tilt = (r() - 0.5) * 8;
  const body = person.color;
  const uid = `b${seed.toString(36)}${person.color.slice(1)}`;

  // The ring is drawn inside the SVG (not a CSS box-shadow): iOS WebKit clips a
  // box-shadow on an animated <svg>, and html-to-image draws it out of place in the
  // share picture. The SVG is drawn RING px bigger on each side and positioned over a
  // size×size box, so the layout is the same as without a ring.
  const pad = ring ? (RING * 100) / size : 0;
  const svg = (
    <svg
      viewBox={`${-pad} ${-pad} ${100 + pad * 2} ${100 + pad * 2}`}
      width={size + (ring ? RING * 2 : 0)}
      height={size + (ring ? RING * 2 : 0)}
      className={ring ? undefined : className}
      style={ring ? { position: "absolute", top: -RING, left: -RING } : { borderRadius: "50%", flexShrink: 0 }}
      aria-hidden
    >
      <defs>
        <clipPath id={`${uid}c`}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}c)`}>
        <rect width="100" height="100" fill={tint(body, 0.78)} />
        <circle cx="82" cy="18" r="14" fill={tint(body, 0.62)} />
        <circle cx="14" cy="86" r="10" fill={tint(body, 0.62)} />
        <g transform={`rotate(${tilt} 50 70)`}>
          {/* body */}
          <path
            d="M50 24 C77 24 89 43 89 64 L91 104 L9 104 L11 64 C11 43 23 24 50 24 Z"
            fill={body}
          />
          <ellipse cx="33" cy="39" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-32 33 39)" />
          {/* blush */}
          {blush && (
            <>
              <ellipse cx="29" cy="68" rx="6.5" ry="4" fill="#FF6F91" opacity=".45" />
              <ellipse cx="71" cy="68" rx="6.5" ry="4" fill="#FF6F91" opacity=".45" />
            </>
          )}
          <Eyes kind={eye} />
          <Mouth kind={mouth} />
          <Hat kind={hat} color={acc} body={body} />
        </g>
      </g>
      {ring && (
        // slightly overlaps the face so no hairline gap shows between them
        <circle cx="50" cy="50" r={50 + pad / 2 - 0.4} fill="none" stroke={ring} strokeWidth={pad + 0.8} />
      )}
    </svg>
  );
  if (!ring) return svg;
  return (
    <span
      className={className}
      style={{ position: "relative", display: "inline-block", width: size, height: size, flexShrink: 0, verticalAlign: "middle" }}
    >
      {svg}
    </span>
  );
}

function Eyes({ kind }: { kind: number }) {
  const s = { stroke: INK, strokeWidth: 3.6, strokeLinecap: "round" as const, fill: "none" };
  switch (kind) {
    case 0: // dots
      return (
        <g fill={INK}>
          <circle cx="38" cy="57" r="4.6" />
          <circle cx="62" cy="57" r="4.6" />
          <circle cx="39.6" cy="55.4" r="1.6" fill="#fff" />
          <circle cx="63.6" cy="55.4" r="1.6" fill="#fff" />
        </g>
      );
    case 1: // happy ^^
      return (
        <g {...s}>
          <path d="M32 59 q6 -8 12 0" />
          <path d="M56 59 q6 -8 12 0" />
        </g>
      );
    case 2: // big shiny
      return (
        <g fill={INK}>
          <ellipse cx="38" cy="57" rx="6.4" ry="7.4" />
          <ellipse cx="62" cy="57" rx="6.4" ry="7.4" />
          <circle cx="40.4" cy="54" r="2.6" fill="#fff" />
          <circle cx="64.4" cy="54" r="2.6" fill="#fff" />
          <circle cx="36.4" cy="60" r="1.2" fill="#fff" />
          <circle cx="60.4" cy="60" r="1.2" fill="#fff" />
        </g>
      );
    case 3: // wink
      return (
        <g>
          <circle cx="38" cy="57" r="4.6" fill={INK} />
          <circle cx="39.6" cy="55.4" r="1.6" fill="#fff" />
          <path d="M56 58 q6 -7 12 0" {...s} />
        </g>
      );
    case 4: // sleepy / chill
      return (
        <g {...s}>
          <path d="M32 56 q6 5 12 0" />
          <path d="M56 56 q6 5 12 0" />
        </g>
      );
    case 5: // hearts
      return (
        <g fill="#FF3D6E">
          <path d="M38 63 l-6 -6 a3.6 3.6 0 0 1 6 -4 a3.6 3.6 0 0 1 6 4 z" />
          <path d="M62 63 l-6 -6 a3.6 3.6 0 0 1 6 -4 a3.6 3.6 0 0 1 6 4 z" />
        </g>
      );
    default: // sparkle stars
      return (
        <g fill={INK}>
          <path d="M38 50 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
          <path d="M62 50 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
        </g>
      );
  }
}

function Mouth({ kind }: { kind: number }) {
  const s = { stroke: INK, strokeWidth: 3.4, strokeLinecap: "round" as const, fill: "none" };
  switch (kind) {
    case 0:
      return <path d="M43 69 q7 7 14 0" {...s} />;
    case 1: // big open grin
      return (
        <g>
          <path d="M41 67 h18 q0 12 -9 12 q-9 0 -9 -12 z" fill={INK} />
          <path d="M45 76 q5 -4 10 0 q-5 3 -10 0z" fill="#FF6F91" />
        </g>
      );
    case 2: // cat :3
      return <path d="M41 68 q4.5 5 9 0 q4.5 5 9 0" {...s} />;
    case 3: // ooh
      return <ellipse cx="50" cy="71" rx="3.6" ry="4.4" fill={INK} />;
    case 4: // tongue out
      return (
        <g>
          <path d="M42 68 q8 6 16 0" {...s} />
          <path d="M50 70 h6 v4 a3 3 0 0 1 -6 0z" fill="#FF6F91" />
        </g>
      );
    default: // smirk
      return <path d="M43 71 q8 3 14 -4" {...s} />;
  }
}

function Hat({ kind, color, body }: { kind: number; color: string; body: string }) {
  switch (kind) {
    case 1: // party hat
      return (
        <g>
          <path d="M50 4 L37 30 L63 30 Z" fill={color} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M44 17 l9 3 M41 24 l15 4" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".9" />
          <circle cx="50" cy="5" r="4.4" fill="#fff" stroke={INK} strokeWidth="2.2" />
        </g>
      );
    case 2: // beanie
      return (
        <g>
          <path d="M22 36 C22 14 78 14 78 36 Z" fill={color} stroke={INK} strokeWidth="2.4" />
          <rect x="18" y="32" width="64" height="10" rx="5" fill={color} stroke={INK} strokeWidth="2.4" />
          <circle cx="50" cy="13" r="5.5" fill="#fff" stroke={INK} strokeWidth="2.2" />
        </g>
      );
    case 3: // bow
      return (
        <g transform="translate(66 27) rotate(18)" stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
          <path d="M0 0 L-13 -8 L-13 8 Z" fill={color} />
          <path d="M0 0 L13 -8 L13 8 Z" fill={color} />
          <circle r="4" fill={color} />
        </g>
      );
    case 4: // sprout
      return (
        <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
          <path d="M50 25 C50 18 50 14 50 10" fill="none" strokeLinecap="round" />
          <path d="M50 14 C42 4 31 8 33 15 C38 18 46 18 50 14 Z" fill="#36C98E" />
          <path d="M50 12 C57 2 69 6 67 13 C62 16 54 16 50 12 Z" fill="#5FE0A5" />
        </g>
      );
    case 5: // crown
      return (
        <path
          d="M33 30 L35 13 L43 22 L50 9 L57 22 L65 13 L67 30 Z"
          fill="#FFD23F"
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      );
    case 6: // headphones
      return (
        <g stroke={INK} strokeWidth="2.4">
          <path d="M16 58 C14 22 86 22 84 58" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
          <rect x="7" y="50" width="13" height="20" rx="6" fill={color} />
          <rect x="80" y="50" width="13" height="20" rx="6" fill={color} />
        </g>
      );
    case 7: // shades
      return (
        <g>
          <path d="M26 52 h20 v6 a8 8 0 0 1 -8 8 h-4 a8 8 0 0 1 -8 -8z" fill={INK} />
          <path d="M54 52 h20 v6 a8 8 0 0 1 -8 8 h-4 a8 8 0 0 1 -8 -8z" fill={INK} />
          <path d="M46 54 h8" stroke={INK} strokeWidth="3" />
          <path d="M30 55 l5 -2" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".7" />
        </g>
      );
    case 8: // halo
      return <ellipse cx="50" cy="14" rx="17" ry="5" fill="none" stroke="#FFD23F" strokeWidth="4.5" />;
    case 9: // cap
      return (
        <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
          <path d="M24 36 C24 16 76 16 76 36 Z" fill={color} />
          <path d="M70 34 C82 33 92 36 94 40 L72 40 Z" fill={color} />
          <circle cx="50" cy="19" r="2.6" fill={INK} stroke="none" />
        </g>
      );
    case 10: // antenna
      return (
        <g stroke={INK} strokeWidth="2.4">
          <path d="M50 25 L50 11" strokeLinecap="round" />
          <circle cx="50" cy="9" r="5" fill={color} />
          <circle cx="48.5" cy="7.5" r="1.4" fill="#fff" stroke="none" />
        </g>
      );
    default: // tuft of hair
      return (
        <path
          d="M44 26 C42 18 48 14 50 17 C51 12 58 12 57 19 C60 17 63 21 58 26"
          fill={body}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      );
  }
}

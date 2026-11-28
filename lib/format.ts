export const rp = (n: number) =>
  (n < 0 ? "-Rp " : "Rp ") + Math.abs(Math.round(n)).toLocaleString("id-ID");

/** "1.234" without the currency */
export const num = (n: number) => Math.round(n).toLocaleString("id-ID");

/** digits only → number ("Rp 12.500" → 12500); keeps a leading minus */
export const parseMoney = (s: string) => {
  const neg = /^\s*-/.test(s);
  const n = Number(s.replace(/\D/g, "") || 0);
  return neg ? -n : n;
};

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const PERSON_COLORS = [
  "#FF7A59",
  "#36C98E",
  "#5B8CFF",
  "#FFB020",
  "#B36BFF",
  "#21C3D6",
  "#FF5FA2",
  "#8BC34A",
  "#FF8F3F",
  "#7C6CFF",
];

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

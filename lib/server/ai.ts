/**
 * SumoPod AI (OpenAI-compatible gateway) → Claude Haiku, server side only.
 * Same setup as Stashed: the key never reaches the browser, the newest Haiku the gateway
 * lists is used unless SUMOPOD_MODEL is set, and replies are parsed tolerantly.
 *
 * Token-lean: the phone runs OCR itself and sends only compact JSON lines — no image.
 */
import "server-only";
import type { AdjustmentType, TidyResult } from "../types";
import type { OcrLine } from "../ocr";

export class AiError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

const config = () => ({
  key: process.env.SUMOPOD_API_KEY ?? "",
  base: (process.env.SUMOPOD_BASE_URL || "https://ai.sumopod.com").replace(
    /\/$/,
    "",
  ),
  model: process.env.SUMOPOD_MODEL ?? "",
});

async function sumopod<T>(path: string, body?: unknown): Promise<T> {
  const { key, base } = config();
  if (!key) throw new AiError("SUMOPOD_API_KEY isn't set on the server", 503);
  const res = await fetch(`${base}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let msg = text.slice(0, 200);
    try {
      msg = JSON.parse(text)?.error?.message ?? msg;
    } catch {}
    throw new AiError(`AI ${res.status}: ${msg}`, res.status);
  }
  return (await res.json()) as T;
}

/** The configured model, or the newest Claude Haiku the gateway offers. */
let pickedModel: string | null = null;
export async function aiModel() {
  const fixed = config().model;
  if (fixed) return fixed;
  if (pickedModel) return pickedModel;
  const { data } = await sumopod<{ data: { id: string }[] }>("/v1/models");
  const haikus = data
    .map((m) => m.id)
    .filter((id) => /claude.*haiku/i.test(id));
  // "claude-haiku-5-5" > "claude-haiku-4-5" > "claude-3-5-haiku…": sort by the version digits
  const ver = (id: string) =>
    (id.match(/\d+/g) ?? [])
      .slice(0, 2)
      .map(Number)
      .reduce((a, n) => a * 100 + n, 0);
  pickedModel = haikus.sort((a, b) => ver(b) - ver(a))[0] ?? null;
  if (!pickedModel)
    throw new AiError(
      "No Claude Haiku model on SumoPod. Set SUMOPOD_MODEL.",
    );
  return pickedModel;
}

const TYPES: AdjustmentType[] = [
  "tax",
  "service",
  "discount",
  "delivery",
  "rounding",
  "other",
];
const SKIP = [
  "header",
  "subtotal",
  "total",
  "payment",
  "change",
  "info",
  "noise",
] as const;

const SYSTEM = `You turn OCR'd Indonesian receipts (restaurant, cafe, shop, delivery app) into clean JSON for a bill-splitting app. Accuracy matters more than anything: every purchased line must end up in the bill exactly once.

The user message is a JSON array of OCR lines {"i": index, "t": text, "n": money numbers found}. OCR makes mistakes: letters for digits (O→0, l/I→1, S→5, B→8), dropped or merged separators, split lines, garbled names. Use the receipt's own arithmetic (qty × unit price, column totals, subtotal, total) to repair numbers.

The single amount printed on an item line is the line total (qty already included), unless the line prints two amounts (unit price and line total). Never reinterpret a line total as a unit price just to make the sums fit. When the sums don't fit, the cause is almost always one misread number (a dropped, extra or wrong digit, e.g. "6.000" read for "66.000"): find the smallest correction that makes items match the subtotal, apply it, and name it in warnings. Never invent items, change quantities or multiply add-ons to make the sums fit: if no single-digit correction explains the difference, a whole line was probably not captured by OCR — keep the items exactly as read, keep the printed subtotal/total, and add a warning like "Items are Rp8.000 short of the subtotal — a line probably didn't scan". A visible difference is far better than a wrong split.

Return:
- merchant: shop name in title case, or "".
- items: everything that was bought. name: cleaned and readable in title case (fix OCR typos, keep the Indonesian menu names, no codes/PLU). qty: integer units. total: whole Rupiah charged for the line = qty × unit price, after any discount printed for that item. note: "" or a short English note such as "+ Extra Shot, less sugar" or "member disc -4.200". lines: every OCR line index used for the item. Add-on / modifier / topping lines printed under an item (often starting with "+", "-", ">" or indented, e.g. "+ Extra Keju 5.000", "Less Sugar") belong to that item: add their price to its total and mention them in note. An item whose name and price are on two OCR lines is one item. A discount line right under an item, before the next item and before the subtotal (e.g. "Disc Member 10% -4.200", "Promo -5.000"), is that item's discount: subtract it from the item's total and mention it in note — it is NOT an adjustment, because only the person who ordered that item gets it. A printed subtotal usually equals the sum of item totals after these item discounts.
- adjustments: bill-level lines that change what is paid: tax (PPN, PB1, pajak), service (service charge), discount (diskon, promo, voucher — negative amount), delivery (ongkir, delivery, packaging/biaya kemasan, platform/app fee), rounding (pembulatan, can be ±), other. label: short English label, keeping local tax names (e.g. "Voucher discount", "Rounding", "PB1 tax", "Service charge", "Delivery fee"). amount: whole Rupiah as it affects the total (discounts negative). percent: the rate when printed (e.g. 10 for "PB1 10%"), else null. lines: OCR line indexes used.
- subtotal / total: the receipt's printed subtotal and final amount to pay (Total, Grand Total, Total Bayar, Jumlah), or null if not printed. Never the cash given.
- skip: every other line that has money numbers, as {"i": index, "why": one of ${SKIP.join(", ")}}. payment = cash/tunai/debit/kartu/QRIS/OVO/GoPay paid amount; change = kembali/kembalian; info = tax already included in prices (DPP, "termasuk PPN"), points, savings summary, total qty, NPWP, phone, dates, table, order numbers.
- warnings: short, casual English sentences (Gen Z tone is fine, max ~18 words each, no emojis) for anything uncertain (a number you repaired, an unreadable line, a total that doesn't match), else [].

Every OCR line index that has money numbers must appear in exactly one of items.lines, adjustments.lines or skip. Check before answering: sum(items.total) + sum(adjustments.amount) must equal total when total is printed.

Reply with only JSON:
{"merchant":"Warung Sederhana","items":[{"name":"Ayam Goreng Kremes","qty":1,"total":28000,"note":"","lines":[3]}],"adjustments":[{"label":"PB1","type":"tax","amount":6930,"percent":10,"lines":[9]}],"subtotal":66000,"total":76230,"skip":[{"i":8,"why":"subtotal"},{"i":10,"why":"total"}],"warnings":[]}`;

interface ChatResponse {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/** the first JSON object in a reply, tolerating code fences and stray text */
function parseJson(text: string): Record<string, unknown> {
  const s = text.replace(/```(?:json)?/gi, "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end < start) throw new AiError("AI didn't reply with JSON");
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch {
    throw new AiError("AI sent broken JSON");
  }
}

const effort = () => {
  const e = process.env.SUMOPOD_REASONING_EFFORT || "low";
  return e === "default" ? "" : e;
};

async function ask(model: string, messages: { role: string; content: string }[]) {
  const t0 = Date.now();
  const res = await sumopod<ChatResponse>("/v1/chat/completions", {
    model,
    max_tokens: 8000,
    messages: [{ role: "system", content: SYSTEM }, ...messages],
    // "low" (default) was as accurate as the model's default in tests, with ~30% fewer
    // output tokens and half the wait; "default" leaves it to the model
    ...(effort() ? { reasoning_effort: effort() } : {}),
  });
  const choice = res.choices?.[0];
  console.log(
    `[tidy] ${res.usage?.prompt_tokens ?? "?"} in / ${res.usage?.completion_tokens ?? "?"} out tokens, ${((Date.now() - t0) / 1000).toFixed(1)}s (${model})`,
  );
  if (choice?.finish_reason === "length")
    throw new AiError("AI reply got cut off");
  const content = choice?.message?.content ?? "";
  return { content, data: parseJson(content) };
}

const int = (v: unknown) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : 0;
};
const intOrNull = (v: unknown) =>
  v === null || v === undefined || v === "" ? null : int(v) || null;
const idxList = (v: unknown) =>
  Array.isArray(v) ? v.map(int).filter((n) => n >= 0) : [];
const str = (v: unknown, max = 80) => String(v ?? "").trim().slice(0, max);

interface Normalized {
  result: Omit<TidyResult, "model" | "passes">;
  used: Set<number>;
}

function normalize(d: Record<string, unknown>): Normalized {
  const used = new Set<number>();
  const items = (Array.isArray(d.items) ? d.items : [])
    .map((x: Record<string, unknown>) => {
      idxList(x.lines).forEach((i) => used.add(i));
      return {
        name: str(x.name) || "Item",
        qty: Math.max(1, int(x.qty) || 1),
        total: int(x.total),
        note: str(x.note, 120) || undefined,
      };
    })
    .filter((x) => x.total !== 0);
  const adjustments = (Array.isArray(d.adjustments) ? d.adjustments : [])
    .map((x: Record<string, unknown>) => {
      idxList(x.lines).forEach((i) => used.add(i));
      const type = TYPES.includes(x.type as AdjustmentType)
        ? (x.type as AdjustmentType)
        : "other";
      let amount = int(x.amount);
      if (type === "discount" && amount > 0) amount = -amount;
      const pct = Number(x.percent);
      return {
        label: str(x.label, 40) || type,
        type,
        amount,
        percent: Number.isFinite(pct) && pct > 0 && pct <= 100 ? pct : null,
      };
    })
    .filter((x) => x.amount !== 0);
  for (const s of Array.isArray(d.skip) ? d.skip : [])
    used.add(int((s as Record<string, unknown>)?.i));
  return {
    result: {
      merchant: str(d.merchant, 60),
      items,
      adjustments,
      printedSubtotal: intOrNull(d.subtotal),
      printedTotal: intOrNull(d.total),
      warnings: (Array.isArray(d.warnings) ? d.warnings : [])
        .map((w) => str(w, 300))
        .filter(Boolean)
        .slice(0, 8),
    },
    used,
  };
}

/** What's wrong with a parse: money lines nobody used, and sums that don't add up. */
function problems(lines: OcrLine[], { result, used }: Normalized) {
  const out: string[] = [];
  const missed = lines
    .map((l, i) => ({ ...l, i }))
    .filter((l) => l.n.length && !used.has(l.i));
  for (const l of missed)
    out.push(`Line ${l.i} ("${l.t}") is not in items, adjustments or skip.`);
  const sub = result.items.reduce((s, i) => s + i.total, 0);
  const all = sub + result.adjustments.reduce((s, a) => s + a.amount, 0);
  if (result.printedTotal != null && all !== result.printedTotal)
    out.push(
      `items + adjustments = ${all}, but the receipt total is ${result.printedTotal} (difference ${result.printedTotal - all}).`,
    );
  if (result.printedSubtotal != null && sub !== result.printedSubtotal) {
    // some receipts print the subtotal after tax/service — that's fine
    const withCharges =
      sub +
      result.adjustments
        .filter((a) => a.type === "tax" || a.type === "service")
        .reduce((s, a) => s + a.amount, 0);
    if (withCharges !== result.printedSubtotal)
      out.push(
        `sum of item totals = ${sub}, but the printed subtotal is ${result.printedSubtotal}. An item-level discount or add-on may be in adjustments instead of on its item, or an item was missed/misread.`,
      );
  }
  if (!result.items.length) out.push("No items found.");
  return out;
}

export type TidyStage = "tidy" | "verify";

/**
 * Pass 1: tidy the OCR JSON. Then check it in code; if a money line was missed or the
 * sums don't match the printed total, pass 2 sends the exact problems back for a fix.
 */
export async function tidyReceipt(
  lines: OcrLine[],
  onStage: (s: TidyStage) => void,
): Promise<TidyResult> {
  const model = await aiModel();
  const input = JSON.stringify(lines.map((l, i) => ({ i, t: l.t, n: l.n })));

  onStage("tidy");
  const first = await ask(model, [{ role: "user", content: input }]);
  let best = normalize(first.data);
  let issues = problems(lines, best);
  let passes = 1;

  if (issues.length) {
    onStage("verify");
    passes = 2;
    console.log(`[tidy] recheck: ${issues.join(" | ")}`);
    try {
      const second = await ask(model, [
        { role: "user", content: input },
        { role: "assistant", content: first.content },
        {
          role: "user",
          content: `Your answer has problems:\n- ${issues.join("\n- ")}\nRe-read the OCR lines (OCR may have misread a digit; use the receipt arithmetic) and reply with the full corrected JSON in the same shape. If the difference cannot be explained by a misread number, do not force the sums to match: keep the items as read and explain the difference in warnings.`,
        },
      ]);
      const fixed = normalize(second.data);
      const fixedIssues = problems(lines, fixed);
      if (fixedIssues.length <= issues.length) {
        best = fixed;
        issues = fixedIssues;
      }
    } catch (e) {
      console.log(`[tidy] recheck failed: ${(e as Error).message}`);
    }
  }

  const { result } = best;
  return { ...result, model, passes };
}

/** If APP_TOKEN is set, every call must send it as X-BagiBareng-Token. */
export function checkAppToken(req: Request) {
  const expected = process.env.APP_TOKEN;
  if (!expected) return;
  if (req.headers.get("x-bagibareng-token") !== expected)
    throw new AiError("Wrong app token", 401);
}

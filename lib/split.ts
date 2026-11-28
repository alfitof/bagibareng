import type { Adjustment, Assignments, Bill, Item, Person } from "./types";

export const itemsSubtotal = (items: Item[]) =>
  items.reduce((s, i) => s + i.total, 0);

/** an adjustment's Rupiah value (percent ones follow the current subtotal) */
export const adjAmount = (a: Adjustment, subtotal: number) =>
  a.percent != null ? Math.round((subtotal * a.percent) / 100) : a.amount;

export const adjustmentsTotal = (adjs: Adjustment[], subtotal: number) =>
  adjs.reduce((s, a) => s + adjAmount(a, subtotal), 0);

export const billTotal = (bill: Pick<Bill, "items" | "adjustments">) => {
  const sub = itemsSubtotal(bill.items);
  return sub + adjustmentsTotal(bill.adjustments, sub);
};

const portionsOf = (a: Assignments, itemId: string) =>
  Object.entries(a[itemId] ?? {}).filter(([, w]) => w > 0);

export const isAssigned = (a: Assignments, itemId: string) =>
  portionsOf(a, itemId).length > 0;

export interface PersonLine {
  label: string;
  /** exact (fractional) share — rounded only for display */
  amount: number;
  /** "1/3", "2 of 3", … */
  detail?: string;
  kind: "item" | "adjustment";
}

export interface PersonShare {
  person: Person;
  itemsSubtotal: number;
  lines: PersonLine[];
  /** whole Rupiah; all totals add up to exactly `assignedTotal` */
  total: number;
}

export interface SplitResult {
  shares: PersonShare[];
  grandTotal: number;
  /** sum of items nobody has been assigned to */
  unassignedTotal: number;
  unassignedItems: Item[];
}

/**
 * Largest-remainder rounding: floor every share, then hand the leftover Rupiah to the
 * biggest fractional parts, so the rounded shares add up to exactly `target`.
 */
export function roundToTarget(exact: number[], target: number): number[] {
  const floors = exact.map(Math.floor);
  let left = target - floors.reduce((s, n) => s + n, 0);
  const order = exact
    .map((v, i) => ({ i, r: v - Math.floor(v) }))
    .sort((a, b) => b.r - a.r || a.i - b.i);
  const out = [...floors];
  for (let k = 0; left > 0 && order.length; k = (k + 1) % order.length, left--)
    out[order[k].i] += 1;
  for (let k = 0; left < 0 && order.length; k = (k + 1) % order.length, left++)
    out[order[order.length - 1 - k].i] -= 1;
  return out;
}

export function computeSplit(bill: Bill): SplitResult {
  const { people, items, adjustments, assignments } = bill;
  const idx = new Map(people.map((p, i) => [p.id, i]));
  const exactItems = people.map(() => 0);
  const lines: PersonLine[][] = people.map(() => []);
  const unassignedItems: Item[] = [];

  for (const item of items) {
    const parts = portionsOf(assignments, item.id).filter(([pid]) =>
      idx.has(pid),
    );
    const weight = parts.reduce((s, [, w]) => s + w, 0);
    if (!weight) {
      unassignedItems.push(item);
      continue;
    }
    for (const [pid, w] of parts) {
      const i = idx.get(pid)!;
      const share = (item.total * w) / weight;
      exactItems[i] += share;
      lines[i].push({
        kind: "item",
        label: item.qty > 1 ? `${item.name} ×${item.qty}` : item.name,
        amount: share,
        detail:
          parts.length === 1
            ? undefined
            : item.qty > 1 && weight === item.qty
              ? `${w} of ${item.qty}`
              : w === 1
                ? `1/${weight}`
                : `${w}/${weight}`,
      });
    }
  }

  const subtotal = itemsSubtotal(items);
  const assignedSub = exactItems.reduce((s, n) => s + n, 0);
  const exact = [...exactItems];

  for (const adj of adjustments) {
    const amount = adjAmount(adj, subtotal);
    if (!amount || !people.length) continue;
    // a charge on the whole bill: the part belonging to unassigned items stays unassigned
    const covered = subtotal ? assignedSub / subtotal : 1;
    for (let i = 0; i < people.length; i++) {
      const share =
        adj.split === "equal"
          ? (amount * covered) / people.length
          : assignedSub
            ? (amount * covered * exactItems[i]) / assignedSub
            : 0;
      if (!share) continue;
      exact[i] += share;
      lines[i].push({
        kind: "adjustment",
        label: adj.percent != null ? `${adj.label} ${adj.percent}%` : adj.label,
        amount: share,
        detail: adj.split === "equal" ? `split ${people.length} ways` : undefined,
      });
    }
  }

  const grandTotal = billTotal(bill);
  const assignedTotal = Math.round(exact.reduce((s, n) => s + n, 0));
  const totals = roundToTarget(exact, assignedTotal);

  return {
    shares: people.map((person, i) => ({
      person,
      itemsSubtotal: exactItems[i],
      lines: lines[i],
      total: totals[i],
    })),
    grandTotal,
    unassignedTotal: grandTotal - assignedTotal,
    unassignedItems,
  };
}

/** WhatsApp-ready text (uses *bold*) */
export function shareText(bill: Bill, result: SplitResult, only?: string) {
  const rpx = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");
  const head = `🧾 *${bill.title || "The bill"}*\nhere's the damage 💸`;
  const blocks = result.shares
    .filter((s) => !only || s.person.id === only)
    .map((s) => {
      const body = s.lines
        .map(
          (l) =>
            `  • ${l.label}${l.detail ? ` (${l.detail})` : ""}: ${rpx(l.amount)}`,
        )
        .join("\n");
      return `*${s.person.name}: ${rpx(s.total)}*${bill.paid[s.person.id] ? " ✅ paid" : ""}\n${body}`;
    });
  const foot = only
    ? "\n\nPls send when u can, ty 🫶"
    : `\n\nTotal: *${rpx(result.grandTotal)}* · ${bill.people.length} people\nPay up, no cap 🫶`;
  return `${head}\n\n${blocks.join("\n\n")}${foot}\n\nsplit with BagiBareng ✨`;
}

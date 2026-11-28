"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { adjAmount, billTotal, itemsSubtotal } from "@/lib/split";
import { rp, uid } from "@/lib/format";
import type { Adjustment, AdjustmentType, Item } from "@/lib/types";
import { ScanOverlay, useScan } from "../Scan";
import {
  BottomBar,
  Button,
  Card,
  Icon,
  MoneyInput,
  Sheet,
  Stepper,
  TextInput,
  TopBar,
  cx,
} from "../ui";

const ADJ_PRESETS: {
  label: string;
  type: AdjustmentType;
  percent?: number;
  split: Adjustment["split"];
}[] = [
  { label: "PPN (VAT)", type: "tax", percent: 11, split: "proportional" },
  { label: "PB1", type: "tax", percent: 10, split: "proportional" },
  { label: "Service", type: "service", percent: 5, split: "proportional" },
  { label: "Discount", type: "discount", split: "proportional" },
  { label: "Delivery", type: "delivery", split: "equal" },
  { label: "Other fee", type: "other", split: "proportional" },
];

export default function ReviewScreen() {
  const { bill, update, go, closeBill } = useStore();
  const scan = useScan();
  const [editItem, setEditItem] = useState<Item | null>(null);
  const [editAdj, setEditAdj] = useState<Adjustment | null>(null);
  const [adjPicker, setAdjPicker] = useState(false);
  const [rawOpen, setRawOpen] = useState(false);
  const [rawDraft, setRawDraft] = useState("");
  if (!bill) return null;

  const subtotal = itemsSubtotal(bill.items);
  const total = billTotal(bill);
  const printed = bill.check.printedTotal;
  const diff = printed != null ? printed - total : null;

  const saveItem = (it: Item) =>
    update((b) => ({
      items: b.items.some((x) => x.id === it.id)
        ? b.items.map((x) => (x.id === it.id ? it : x))
        : [...b.items, it],
    }));
  const deleteItem = (id: string) =>
    update((b) => {
      const assignments = { ...b.assignments };
      delete assignments[id];
      return { items: b.items.filter((x) => x.id !== id), assignments };
    });
  const saveAdj = (a: Adjustment) =>
    update((b) => ({
      adjustments: b.adjustments.some((x) => x.id === a.id)
        ? b.adjustments.map((x) => (x.id === a.id ? a : x))
        : [...b.adjustments, a],
    }));

  return (
    <div>
      <TopBar
        title="Vibe check the items"
        step="review"
        onBack={() => {
          if (confirm("Bail on this split? The cleaned-up items will be gone.")) closeBill();
        }}
      />
      <div className="space-y-4 px-4 pt-1">
        {/* the spot's name: AI fills it from the receipt header when it can read one */}
        <label className="block">
          <span className="mb-0.5 block text-[12px] font-bold tracking-wide text-ink-soft uppercase">
            Spot name
          </span>
          <span className="flex items-center gap-2 border-b-2 border-dashed border-ink/20 pb-1 focus-within:border-brand">
            <input
              value={bill.title}
              onChange={(e) => update({ title: e.target.value })}
              placeholder="Where'd y'all eat? 🍽️"
              className="min-w-0 flex-1 bg-transparent font-display text-[24px] font-bold outline-none placeholder:text-ink/40"
            />
            <Icon name="edit" size={20} className="shrink-0 text-ink-soft" />
          </span>
        </label>

        {/* reconciliation with the printed total */}
        {bill.items.length > 0 && (
          <div
            className={cx(
              "flex animate-rise items-start gap-3 rounded-2xl border-2 px-4 py-3",
              diff === 0 && "border-ok/40 bg-ok-soft text-ok",
              diff !== null && diff !== 0 && "border-warn/40 bg-warn-soft text-warn",
              diff === null && "border-ink/15 bg-paper text-ink-soft",
            )}
          >
            <Icon name={diff === 0 ? "check" : "alert"} size={20} stroke={2.4} className="mt-0.5 shrink-0" />
            <div className="text-[13.5px] leading-snug font-medium">
              {diff === 0 ? (
                <>Matches the receipt total <b className="tnum">{rp(printed!)}</b>. Nothing missed, we love to see it ✨</>
              ) : diff !== null ? (
                <>
                  Hmm, we&apos;re <b>{rp(Math.abs(diff))} {diff > 0 ? "short" : "over"}</b> vs the receipt&apos;s{" "}
                  <b className="tnum">{rp(printed!)}</b>. Something&apos;s missing or misread, give it a look 👀
                  <button className="mt-1 block font-bold underline" onClick={() => update((b) => ({ check: { ...b.check, printedTotal: total } }))}>
                    Nah, the receipt total really is {rp(total)}
                  </button>
                </>
              ) : (
                <>Couldn&apos;t find the receipt total. Double-check everything&apos;s there.</>
              )}
            </div>
          </div>
        )}

        {bill.check.warnings.length > 0 && (
          <Card className="border-dashed p-4 shadow-none">
            <div className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-ink-soft">
              <Icon name="sparkle" size={15} /> AI notes
            </div>
            <ul className="space-y-1 text-[13px] text-ink-soft">
              {bill.check.warnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </Card>
        )}

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <h2 className="font-display text-[17px] font-bold">
              Items <span className="ml-1 rounded-full border-2 border-ink bg-[#FFD23F] px-2 text-[13px] text-ink">{bill.items.length}</span>
            </h2>
            <span className="text-[12px] text-ink-faint">tap to edit</span>
          </div>
          {bill.items.length === 0 && (
            <p className="px-4 py-6 text-center text-[14px] text-ink-soft">No items yet. Add some below 👇</p>
          )}
          <ul className="divide-y-2 divide-dashed divide-ink/10">
            {bill.items.map((it) => (
              <li key={it.id}>
                <button onClick={() => setEditItem(it)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-cream">
                  <span className="tnum flex h-8 min-w-8 items-center justify-center rounded-lg border-2 border-ink bg-[#FFF3C4] px-1.5 text-[13px] font-extrabold">
                    {it.qty}×
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{it.name}</span>
                    {(it.note || it.qty > 1) && (
                      <span className="block truncate text-[12.5px] text-ink-soft">
                        {it.qty > 1 && `@ ${rp(it.total / it.qty)}`}
                        {it.qty > 1 && it.note && " · "}
                        {it.note}
                      </span>
                    )}
                  </span>
                  <span className="tnum text-[15px] font-bold">{rp(it.total)}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            onClick={() => setEditItem({ id: uid(), name: "", qty: 1, total: 0 })}
            className="flex w-full items-center justify-center gap-1.5 border-t-2 border-dashed border-ink/15 py-3.5 text-[14px] font-bold text-brand active:bg-cream"
          >
            <Icon name="plus" size={18} /> Add item
          </button>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <h2 className="font-display text-[17px] font-bold">Tax, service & discounts</h2>
          </div>
          {bill.adjustments.length === 0 && (
            <p className="px-4 pb-3 text-[13px] text-ink-soft">None. Add one if the receipt has tax, service or a discount.</p>
          )}
          <ul className="divide-y-2 divide-dashed divide-ink/10">
            {bill.adjustments.map((a) => {
              const v = adjAmount(a, subtotal);
              return (
                <li key={a.id}>
                  <button onClick={() => setEditAdj(a)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-cream">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">
                        {a.label}
                        {a.percent != null && <span className="text-ink-soft"> {a.percent}%</span>}
                      </span>
                      <span className="text-[12.5px] text-ink-soft">
                        {a.split === "equal" ? "Split equally" : "Based on what you ate"}
                      </span>
                    </span>
                    <span className={cx("tnum text-[15px] font-bold", v < 0 && "text-ok")}>{rp(v)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            onClick={() => setAdjPicker(true)}
            className="flex w-full items-center justify-center gap-1.5 border-t-2 border-dashed border-ink/15 py-3.5 text-[14px] font-bold text-brand active:bg-cream"
          >
            <Icon name="plus" size={18} /> Add fee / discount
          </button>
        </Card>

        <Card className="p-4">
          <Row label="Items subtotal" value={rp(subtotal)} />
          {bill.adjustments.map((a) => (
            <Row key={a.id} label={a.label} value={rp(adjAmount(a, subtotal))} />
          ))}
          <div className="my-2 border-t-2 border-dashed border-ink/20" />
          <div className="flex items-baseline justify-between">
            <span className="font-extrabold">Total</span>
            <span className="tnum font-display text-[24px] font-extrabold">{rp(total)}</span>
          </div>
        </Card>

        {bill.rawText && (
          <Card className="border-dashed p-4 shadow-none">
            <button className="flex w-full items-center justify-between text-[14px] font-semibold text-ink-soft" onClick={() => { setRawDraft(bill.rawText); setRawOpen((v) => !v); }}>
              <span className="flex items-center gap-2"><Icon name="text" size={18} /> Raw OCR text</span>
              <span>{rawOpen ? "Hide" : "View / fix"}</span>
            </button>
            {rawOpen && (
              <>
                <textarea
                  value={rawDraft}
                  onChange={(e) => setRawDraft(e.target.value)}
                  rows={10}
                  className="mt-3 w-full rounded-2xl border-2 border-ink/15 bg-paper p-3 font-mono text-[13px] outline-none focus:border-brand"
                />
                <p className="mt-2 text-[12.5px] text-ink-soft">Fix any misread numbers or lines, then rerun. Who-ate-what will reset.</p>
                <Button variant="dark" className="mt-3 w-full" onClick={() => scan.run({ text: rawDraft }).then((ok) => ok && setRawOpen(false))}>
                  <Icon name="sparkle" size={18} /> Rerun with AI
                </Button>
              </>
            )}
          </Card>
        )}
      </div>

      <BottomBar>
        <Button size="lg" className="w-full" disabled={!bill.items.length} onClick={() => go("people")}>
          Next: who&apos;s in the squad? 👀
        </Button>
      </BottomBar>

      <ItemSheet item={editItem} onClose={() => setEditItem(null)} onSave={saveItem} onDelete={deleteItem} />
      <AdjSheet adj={editAdj} subtotal={subtotal} onClose={() => setEditAdj(null)} onSave={saveAdj}
        onDelete={(id) => update((b) => ({ adjustments: b.adjustments.filter((x) => x.id !== id) }))} />

      <Sheet open={adjPicker} onClose={() => setAdjPicker(false)} title="Add fee / discount">
        <div className="grid grid-cols-2 gap-2.5">
          {ADJ_PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => {
                setAdjPicker(false);
                setEditAdj({ id: uid(), label: p.label, type: p.type, amount: 0, percent: p.percent, split: p.split });
              }}
              className="sticker rounded-2xl bg-paper px-4 py-3.5 text-left active:translate-x-[2px] active:translate-y-[2px]"
            >
              <div className="font-bold">{p.label}</div>
              <div className="text-[12.5px] text-ink-soft">
                {p.percent != null ? `${p.percent}% of subtotal` : p.type === "discount" ? "money off" : p.split === "equal" ? "split equally" : "fixed amount"}
              </div>
            </button>
          ))}
        </div>
      </Sheet>

      <ScanOverlay state={scan.state} onClose={scan.reset} onRetry={() => scan.run({ text: rawDraft })} onToken={scan.reset} onManual={scan.reset} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-0.5 text-[14px] text-ink-soft">
      <span className="truncate pr-3">{label}</span>
      <span className="tnum font-semibold text-ink">{value}</span>
    </div>
  );
}

function ItemSheet({
  item,
  onClose,
  onSave,
  onDelete,
}: {
  item: Item | null;
  onClose: () => void;
  onSave: (i: Item) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <Sheet open={!!item} onClose={onClose} title={item?.name ? "Edit item ✏️" : "New item ✨"}>
      {item && <ItemForm key={item.id} item={item} onClose={onClose} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  );
}

function ItemForm({
  item,
  onClose,
  onSave,
  onDelete,
}: {
  item: Item;
  onClose: () => void;
  onSave: (i: Item) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState(item.name);
  const [qty, setQty] = useState(item.qty);
  const [unit, setUnit] = useState(Math.round(item.total / item.qty));
  const [total, setTotal] = useState(item.total);
  const isNew = !item.name;
  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1.5 block text-[13px] font-semibold text-ink-soft">Name</label>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Nasi goreng, obviously" autoFocus={isNew} />
      </div>
      <div className="flex items-end gap-3">
        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-ink-soft">Qty</label>
          <Stepper value={qty} min={1} onChange={(q) => { setQty(q); setTotal(unit * q); }} />
        </div>
        <div className="min-w-0 flex-1">
          <label className="mb-1.5 block text-[13px] font-semibold text-ink-soft">Unit price</label>
          <MoneyInput value={unit} onChange={(u) => { setUnit(u); setTotal(u * qty); }} />
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-[13px] font-semibold text-ink-soft">Line total (as on receipt)</label>
        <MoneyInput value={total} onChange={(t) => { setTotal(t); setUnit(Math.round(t / qty)); }} />
      </div>
      <div className="flex gap-2 pt-1">
        {!isNew && (
          <Button variant="danger" onClick={() => { onDelete(item.id); onClose(); }} aria-label="Delete item">
            <Icon name="trash" size={18} />
          </Button>
        )}
        <Button
          className="flex-1"
          disabled={!name.trim() || !total}
          onClick={() => { onSave({ ...item, name: name.trim(), qty, total }); onClose(); }}
        >
          Save
        </Button>
      </div>
    </div>
  );
}

function AdjSheet({
  adj,
  subtotal,
  onClose,
  onSave,
  onDelete,
}: {
  adj: Adjustment | null;
  subtotal: number;
  onClose: () => void;
  onSave: (a: Adjustment) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <Sheet open={!!adj} onClose={onClose} title={adj?.label ?? ""}>
      {adj && <AdjForm key={adj.id} adj={adj} subtotal={subtotal} onClose={onClose} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  );
}

function AdjForm({
  adj,
  subtotal,
  onClose,
  onSave,
  onDelete,
}: {
  adj: Adjustment;
  subtotal: number;
  onClose: () => void;
  onSave: (a: Adjustment) => void;
  onDelete: (id: string) => void;
}) {
  const [a, setA] = useState<Adjustment>(adj);
  const usePct = a.percent != null;
  const value = adjAmount(a, subtotal);
  const isDiscount = a.type === "discount";
  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1.5 block text-[13px] font-semibold text-ink-soft">Name</label>
        <TextInput value={a.label} onChange={(e) => setA({ ...a, label: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-2xl border-2 border-ink bg-cream p-1 text-[14px] font-bold">
        {[
          ["Percent", true],
          ["Amount", false],
        ].map(([l, pct]) => (
          <button
            key={String(l)}
            onClick={() => setA(pct ? { ...a, percent: a.percent ?? 10 } : { ...a, percent: undefined, amount: value })}
            className={cx("h-10 rounded-xl", usePct === pct ? "bg-ink text-white" : "text-ink-soft")}
          >
            {l}
          </button>
        ))}
      </div>
      {usePct ? (
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-28 items-center rounded-2xl border-2 border-ink/15 bg-paper px-4 focus-within:border-brand">
            <input
              inputMode="decimal"
              value={String(Math.abs(a.percent ?? 0))}
              onChange={(e) => {
                const p = Math.min(100, Number(e.target.value.replace(",", ".").replace(/[^\d.]/g, "")) || 0);
                setA({ ...a, percent: isDiscount ? -p : p });
              }}
              className="tnum w-full bg-transparent text-[16px] font-semibold outline-none"
            />
            <span className="font-semibold text-ink-faint">%</span>
          </div>
          <span className="text-[14px] text-ink-soft">
            = <b className="tnum text-ink">{rp(value)}</b> of {rp(subtotal)}
          </span>
        </div>
      ) : (
        <MoneyInput
          value={Math.abs(a.amount)}
          onChange={(n) => setA({ ...a, amount: isDiscount ? -Math.abs(n) : n })}
          allowNegative={a.type === "rounding"}
        />
      )}
      <div>
        <label className="mb-1.5 block text-[13px] font-semibold text-ink-soft">How to split it</label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["proportional", "By portion", "big eaters pay more"],
              ["equal", "Equal", "everyone pays the same"],
            ] as const
          ).map(([k, t, s]) => (
            <button
              key={k}
              onClick={() => setA({ ...a, split: k })}
              className={cx(
                "rounded-2xl border-2 px-3 py-2.5 text-left",
                a.split === k ? "border-ink bg-brand-soft shadow-[3px_3px_0_var(--color-ink)]" : "border-ink/15",
              )}
            >
              <div className="text-[14px] font-bold">{t}</div>
              <div className="text-[12px] text-ink-soft">{s}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        <Button variant="danger" onClick={() => { onDelete(a.id); onClose(); }} aria-label="Delete">
          <Icon name="trash" size={18} />
        </Button>
        <Button className="flex-1" disabled={!a.label.trim() || !value} onClick={() => { onSave({ ...a, label: a.label.trim() }); onClose(); }}>
          Save
        </Button>
      </div>
    </div>
  );
}

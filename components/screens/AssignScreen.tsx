"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { computeSplit, isAssigned } from "@/lib/split";
import { rp } from "@/lib/format";
import type { Assignments, Item } from "@/lib/types";
import { Avatar, BottomBar, Button, Card, FadeBackdrop, Icon, Sheet, Stepper, TopBar, cx } from "../ui";

export default function AssignScreen() {
  const { bill, update, go } = useStore();
  const [focus, setFocus] = useState<string | null>(null);
  const [portionItem, setPortionItem] = useState<Item | null>(null);
  if (!bill) return null;

  const a = bill.assignments;
  const setParts = (itemId: string, parts: Record<string, number>) =>
    update((b) => ({ assignments: { ...b.assignments, [itemId]: parts } }));
  const toggle = (item: Item, pid: string) => {
    const parts = { ...(a[item.id] ?? {}) };
    if (parts[pid]) delete parts[pid];
    else parts[pid] = 1;
    setParts(item.id, parts);
  };
  const everyone = (ids: string[]) =>
    update((b) => {
      const next: Assignments = { ...b.assignments };
      for (const id of ids) next[id] = Object.fromEntries(b.people.map((p) => [p.id, 1]));
      return { assignments: next };
    });

  const split = computeSplit(bill);
  const unassigned = bill.items.filter((i) => !isAssigned(a, i.id));
  const done = bill.items.length - unassigned.length;
  const focusPerson = bill.people.find((p) => p.id === focus);
  const focusTotal = split.shares.find((s) => s.person.id === focus)?.total ?? 0;

  return (
    <div>
      <TopBar title="Who ate what? 🍴" step="assign" onBack={() => go("people")} />

      {/* person picker: tap a person, then tap everything they had */}
      <div className="sticky top-[calc(env(safe-area-inset-top)+92px)] isolate z-20 pb-2">
        <FadeBackdrop />
        <div className="flex gap-2 overflow-x-auto px-4 pb-1">
          <button
            onClick={() => setFocus(null)}
            className={cx(
              "h-10 shrink-0 rounded-full px-4 text-[14px] font-semibold",
              !focus ? "border-2 border-ink bg-ink text-white" : "border-2 border-ink bg-paper",
            )}
          >
            By item
          </button>
          {bill.people.map((p) => (
            <button
              key={p.id}
              onClick={() => setFocus(focus === p.id ? null : p.id)}
              className={cx(
                "flex h-10 shrink-0 items-center gap-2 rounded-full pr-4 pl-1 text-[14px] font-semibold transition",
                focus === p.id ? "border-2 border-ink text-white shadow-[2px_2px_0_var(--color-ink)]" : "border-2 border-ink bg-paper",
              )}
              style={focus === p.id ? { background: p.color } : undefined}
            >
              <Avatar person={p} size={32} className={focus === p.id ? "ring-2 ring-white/60" : ""} />
              {p.name}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between px-4 pt-1 text-[13px]">
          <span className="text-ink-soft">
            {focusPerson ? (
              <>Tap everything <b style={{ color: focusPerson.color }}>{focusPerson.name}</b> ate</>
            ) : (
              <>
                <b className="text-ink">{done}</b>/{bill.items.length} items claimed
              </>
            )}
          </span>
          {focusPerson ? (
            <span className="tnum font-bold">{rp(focusTotal)}</span>
          ) : (
            <button className="font-bold text-brand" onClick={() => everyone(bill.items.map((i) => i.id))}>
              Split everything evenly
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2.5 px-4 pt-2">
        {bill.items.map((item) => {
          const parts = a[item.id] ?? {};
          const ids = Object.keys(parts).filter((k) => parts[k] > 0);
          const assigned = ids.length > 0;
          const weight = ids.reduce((s, k) => s + parts[k], 0);
          const custom = ids.some((k) => parts[k] !== 1);

          if (focusPerson) {
            const on = !!parts[focusPerson.id];
            return (
              <button
                key={item.id}
                onClick={() => toggle(item, focusPerson.id)}
                className={cx(
                  "flex w-full items-center gap-3 rounded-[20px] border-[2.5px] bg-paper px-4 py-3.5 text-left transition active:scale-[0.98]",
                  on ? "shadow-[3px_3px_0_var(--color-ink)]" : "border-ink/20",
                )}
                style={on ? { borderColor: "#231c18", background: focusPerson.color + "26" } : undefined}
              >
                <span
                  className={cx("flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2", on ? "animate-jelly border-ink text-white" : "border-ink/25")}
                  style={on ? { background: focusPerson.color } : undefined}
                >
                  {on && <Icon name="check" size={15} stroke={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {item.qty > 1 && <span className="text-ink-soft">{item.qty}× </span>}
                    {item.name}
                  </span>
                  <span className="flex items-center gap-1 pt-0.5">
                    {ids.filter((k) => k !== focusPerson.id).map((k) => {
                      const p = bill.people.find((x) => x.id === k);
                      return p ? <Avatar key={k} person={p} size={18} /> : null;
                    })}
                  </span>
                </span>
                <span className="tnum font-bold">{rp(item.total)}</span>
              </button>
            );
          }

          return (
            <Card key={item.id} className={cx("p-4", !assigned && "border-dashed")}>
              <div className="mb-3 flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold leading-snug">
                    {item.qty > 1 && <span className="text-ink-soft">{item.qty}× </span>}
                    {item.name}
                  </div>
                  <div className="text-[12.5px] text-ink-soft">
                    {!assigned
                      ? "unclaimed 👻"
                      : ids.length === 1
                        ? "solo"
                        : custom
                          ? `portions ${ids.map((k) => `${parts[k]}`).join(" : ")}`
                          : `${ids.length} ppl · ${rp(item.total / weight)} each`}
                  </div>
                </div>
                <span className="tnum font-bold">{rp(item.total)}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bill.people.map((p) => {
                  const on = !!parts[p.id];
                  return (
                    <button
                      key={p.id}
                      onClick={() => toggle(item, p.id)}
                      className={cx(
                        "flex h-9 items-center gap-1.5 rounded-full pr-3 pl-1 text-[13px] font-semibold transition active:scale-95",
                        on ? "border-2 border-ink text-white" : "border-2 border-transparent bg-cream text-ink-soft",
                      )}
                      style={on ? { background: p.color } : undefined}
                    >
                      <Avatar person={p} size={27} className={on ? "" : "opacity-60 grayscale-[40%]"} />
                      {p.name}
                      {on && parts[p.id] > 1 && <span className="tnum">×{parts[p.id]}</span>}
                    </button>
                  );
                })}
                {bill.people.length > 1 && (
                  <button
                    onClick={() => everyone([item.id])}
                    className="h-9 rounded-full px-3 text-[13px] font-bold text-brand active:bg-brand-soft"
                  >
                    All
                  </button>
                )}
                {ids.length > 1 && (
                  <button
                    onClick={() => setPortionItem(item)}
                    className="h-9 rounded-full px-3 text-[13px] font-bold text-ink-soft active:bg-black/5"
                  >
                    Portions
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <BottomBar>
        {unassigned.length > 0 ? (
          <div className="space-y-2">
            <div className="text-center text-[13px] font-medium text-warn">
              {unassigned.length} item{unassigned.length > 1 && "s"} ({rp(unassigned.reduce((s, i) => s + i.total, 0))}) still unclaimed 👻
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="lg" className="flex-1 px-3 whitespace-nowrap" onClick={() => everyone(unassigned.map((i) => i.id))}>
                Split rest evenly
              </Button>
              <Button size="lg" className="flex-1 px-3 whitespace-nowrap" disabled>
                Results
              </Button>
            </div>
          </div>
        ) : (
          <Button size="lg" className="w-full" onClick={() => go("result")}>
            See the damage 💸 {rp(split.grandTotal)}
          </Button>
        )}
      </BottomBar>

      <Sheet open={!!portionItem} onClose={() => setPortionItem(null)} title={portionItem?.name}>
        {portionItem && (
          <PortionEditor
            item={portionItem}
            parts={a[portionItem.id] ?? {}}
            people={bill.people}
            onChange={(p) => setParts(portionItem.id, p)}
            onDone={() => setPortionItem(null)}
          />
        )}
      </Sheet>
    </div>
  );
}

function PortionEditor({
  item,
  parts,
  people,
  onChange,
  onDone,
}: {
  item: Item;
  parts: Record<string, number>;
  people: { id: string; name: string; color: string }[];
  onChange: (p: Record<string, number>) => void;
  onDone: () => void;
}) {
  const weight = Object.values(parts).reduce((s, n) => s + n, 0);
  return (
    <div>
      <p className="mb-4 text-[13.5px] text-ink-soft">
        {item.qty > 1
          ? `How many of the ${item.qty} did each person have? e.g. 3 iced teas → Budi 2, Ani 1.`
          : "Set the ratio. e.g. 2 : 1 means the first person pays double."}
      </p>
      <ul className="space-y-2">
        {people.map((p) => {
          const w = parts[p.id] ?? 0;
          return (
            <li key={p.id} className="flex items-center gap-3">
              <Avatar person={p} size={36} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{p.name}</div>
                <div className="tnum text-[12.5px] text-ink-soft">
                  {w ? rp((item.total * w) / weight) : "skip"}
                </div>
              </div>
              <Stepper
                size="sm"
                value={w}
                min={0}
                max={99}
                onChange={(n) => {
                  const next = { ...parts };
                  if (n) next[p.id] = n;
                  else delete next[p.id];
                  onChange(next);
                }}
              />
            </li>
          );
        })}
      </ul>
      {item.qty > 1 && weight !== item.qty && weight > 0 && (
        <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-[12.5px] font-medium text-warn">
          That&apos;s {weight} portions but the receipt says {item.qty}. We&apos;ll still split by the {weight}-portion ratio.
        </p>
      )}
      <Button className="mt-5 w-full" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}

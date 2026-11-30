"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { computeSplit, type PersonShare, type SplitResult } from "@/lib/split";
import { fmtDate, rp } from "@/lib/format";
import type { Bill } from "@/lib/types";
import Confetti from "../Confetti";
import Mascot from "../Mascot";
import { Avatar, BottomBar, Button, Card, Icon, TopBar, cx } from "../ui";

export default function ResultScreen() {
  const { bill, update, go, closeBill, saveToHistory } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);
  /** off-screen posters: "all" = the whole bill, or one per person id */
  const posterRefs = useRef(new Map<string, HTMLDivElement>());
  /** pre-rendered share images, same keys */
  const imagesRef = useRef(new Map<string, File>());

  // keep history in sync with what's on screen (paid marks, edits)
  useEffect(() => {
    saveToHistory();
  }, [saveToHistory]);

  const makePoster = async (key: string) => {
    const node = posterRefs.current.get(key);
    if (!node) return null;
    const { toBlob } = await import("html-to-image");
    const blob = await toBlob(node, { pixelRatio: 3, cacheBust: true });
    const who = key === "all" ? "" : `-${bill?.people.find((p) => p.id === key)?.name ?? ""}`;
    return blob
      ? new File([blob], `bagibareng-${bill?.title || "split"}${who}.png`, { type: "image/png" })
      : null;
  };
  // pre-render the share images whenever the bill changes: the whole bill first, then
  // one per person (one at a time, so the phone stays smooth)
  useEffect(() => {
    imagesRef.current = new Map();
    let alive = true;
    const t = setTimeout(async () => {
      await document.fonts?.ready;
      const keys = [...posterRefs.current.keys()].sort((a, b) => Number(b === "all") - Number(a === "all"));
      for (const key of keys) {
        if (!alive) return;
        const file = await makePoster(key).catch(() => null);
        if (alive && file) imagesRef.current.set(key, file);
      }
    }, 400);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bill]);

  if (!bill) return null;
  const split = computeSplit(bill);
  const printed = bill.check.printedTotal;
  const matches = printed != null && printed === split.grandTotal;
  const paidCount = bill.people.filter((p) => bill.paid[p.id]).length;
  const allPaid = bill.people.length > 0 && paidCount === bill.people.length;
  const top = [...split.shares].sort((a, b) => b.total - a.total)[0];

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(""), 1800);
  };

  /** share the bill as a picture — the whole bill, or just one person's part */
  const shareImage = async (only?: string) => {
    const key = only ?? "all";
    setBusy(true);
    try {
      // usually ready already (made in the background), so the share keeps the tap's
      // user activation — iOS refuses navigator.share after a slow await
      const file = imagesRef.current.get(key) ?? (await makePoster(key));
      if (!file) throw new Error("no image");
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return; // user closed the sheet
        }
      }
      // no file sharing here (desktop, plain http) — save the picture instead
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch {
      flash("Couldn't make the pic, sorry 😵");
    } finally {
      setBusy(false);
    }
  };

  const togglePaid = (id: string) => {
    const willBeAllPaid =
      !bill.paid[id] && bill.people.every((p) => p.id === id || bill.paid[p.id]);
    update((b) => ({ paid: { ...b.paid, [id]: !b.paid[id] } }));
    if (willBeAllPaid) {
      setBurst((n) => n + 1);
      flash("Everyone paid up. Friendship intact 🫶");
    }
  };

  return (
    <div>
      <Confetti key={burst} />
      <TopBar title="The damage 💸" step="result" onBack={() => go("assign")} />
      <div className="space-y-3 px-4 pt-2">
        {/* hero receipt */}
        <div className="relative mb-5 animate-rise drop-shadow-[0_22px_30px_rgb(23_20_15/0.28)]">
          <div className="ink-surface zigzag rounded-t-[30px] px-6 pt-6 pb-7">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-[12.5px] text-white/50">
                  {bill.title || "Untitled split"} · {fmtDate(bill.createdAt)}
                </div>
                <div className="tnum mt-2 font-display text-[clamp(36px,11vw,48px)] leading-[0.95] whitespace-nowrap">
                  {rp(split.grandTotal)}
                </div>
              </div>
              <Mascot size={58} mood={allPaid ? "party" : "happy"} line="#E9E2D8" className="-mt-1 -mr-1 shrink-0" />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-1.5 text-[12px] font-medium">
              <span className="rounded-full bg-white/[0.08] px-2.5 py-1 text-white/75 ring-1 ring-white/10">{bill.people.length} ppl</span>
              <span className="rounded-full bg-white/[0.08] px-2.5 py-1 text-white/75 ring-1 ring-white/10">{bill.items.length} item{bill.items.length === 1 ? "" : "s"}</span>
              {printed != null && (
                <span
                  className={cx(
                    "rounded-full px-2.5 py-1 ring-1",
                    matches ? "bg-[#7CE0A8]/15 text-[#9BEBBE] ring-[#7CE0A8]/25" : "bg-[#F5C46B]/15 text-[#F7D08A] ring-[#F5C46B]/25",
                  )}
                >
                  {matches ? "✓ matches the receipt" : `receipt says ${rp(printed)}`}
                </span>
              )}
              {paidCount > 0 && (
                <span className="rounded-full bg-white/[0.08] px-2.5 py-1 text-white/75 ring-1 ring-white/10">
                  {paidCount}/{bill.people.length} paid
                </span>
              )}
            </div>
          </div>
        </div>

        {split.unassignedTotal !== 0 && (
          <div className="rounded-[20px] bg-warn-soft px-4 py-3.5 text-[13.5px] font-medium text-warn">
            {rp(split.unassignedTotal)} is still unclaimed 👻{" "}
            <button className="font-semibold underline underline-offset-2" onClick={() => go("assign")}>Fix it</button>
          </div>
        )}

        {split.shares.map((s, i) => (
          <PersonCard
            key={s.person.id}
            share={s}
            delay={i * 60}
            crown={split.shares.length > 2 && s === top && s.total > 0}
            open={open === s.person.id}
            paid={!!bill.paid[s.person.id]}
            onToggle={() => setOpen(open === s.person.id ? null : s.person.id)}
            onPaid={() => togglePaid(s.person.id)}
            onShare={() => shareImage(s.person.id)}
          />
        ))}

        <p className="px-4 pt-3 text-center text-[12px] leading-relaxed text-ink-faint">
          Tax, service & discounts are split by what each person ate. Rounding is handled so it
          adds up to exactly {rp(split.grandTotal - split.unassignedTotal)}. Math ain&apos;t mathing? impossible.
        </p>
      </div>

      <BottomBar>
        <div className="flex gap-2.5">
          <Button size="lg" className="min-w-0 flex-1 px-3 whitespace-nowrap" onClick={() => shareImage()} disabled={busy}>
            {busy ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <Icon name="share" size={20} />
            )}
            Send to group
          </Button>
          <Button variant="dark" size="lg" className="w-14 shrink-0 px-0" aria-label="Done" onClick={() => { saveToHistory(); closeBill(); }}>
            <Icon name="check" stroke={2.8} />
          </Button>
        </div>
      </BottomBar>

      {toast && (
        <div className="fixed inset-x-0 bottom-28 z-50 flex justify-center px-4">
          <div className="animate-pop rounded-full bg-ink px-4 py-2.5 text-[13.5px] font-medium text-white shadow-[var(--shadow-lift)]">
            {toast}
          </div>
        </div>
      )}

      {/* rendered off-screen, captured as the shareable images */}
      <div className="pointer-events-none fixed top-0 -left-[9999px]" aria-hidden>
        {["all", ...(split.shares.length > 1 ? split.shares.map((s) => s.person.id) : [])].map((key) => (
          <Poster
            key={key}
            ref={(el) => {
              if (el) posterRefs.current.set(key, el);
              else posterRefs.current.delete(key);
            }}
            bill={bill}
            split={split}
            only={key === "all" ? undefined : key}
          />
        ))}
      </div>
    </div>
  );
}

function PersonCard({
  share,
  open,
  paid,
  delay,
  crown,
  onToggle,
  onPaid,
  onShare,
}: {
  share: PersonShare;
  open: boolean;
  paid: boolean;
  delay: number;
  crown: boolean;
  onToggle: () => void;
  onPaid: () => void;
  onShare: () => void;
}) {
  const { person, total, lines } = share;
  const items = lines.filter((l) => l.kind === "item").length;
  return (
    <Card
      className="animate-rise overflow-hidden"
      style={{ animationDelay: `${delay}ms`, background: person.color + "1c" }}
    >
      <button onClick={onToggle} className="flex w-full items-center gap-3.5 p-4 text-left">
        <span className="relative">
          <Avatar person={person} size={50} ring="#fff" />
          {crown && (
            <span className="absolute -top-1.5 -left-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-paper text-[11px] shadow-[0_2px_6px_rgb(23_20_15/0.2)]">
              👑
            </span>
          )}
          {paid && (
            <span className="absolute -right-1 -bottom-1 flex h-5.5 w-5.5 animate-jelly items-center justify-center rounded-full bg-ok text-white ring-2 ring-paper">
              <Icon name="check" size={12} stroke={3} />
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-semibold">{person.name}</div>
          <div className="mt-0.5 truncate text-[12.5px] text-ink-faint">
            {paid ? (
              <span className="text-ok">paid up ✨</span>
            ) : crown ? (
              <span className="text-brand">main character</span>
            ) : (
              `${items} item${items === 1 ? "" : "s"} · tap to peek`
            )}
          </div>
        </div>
        <div className={cx("tnum shrink-0 font-display text-[23px] leading-none", paid && "text-ink-faint line-through decoration-1")}>
          {rp(total)}
        </div>
      </button>
      {open && (
        <div className="animate-fade border-t border-dashed border-ink/10 px-4 pt-3.5 pb-4">
          <ul className="space-y-1.5">
            {lines.map((l, i) => (
              <li key={i} className="flex justify-between gap-3 text-[13.5px]">
                <span className={cx("min-w-0", l.kind === "adjustment" ? "text-ink-faint" : "")}>
                  {l.label}
                  {l.detail && <span className="ml-1 text-[12px] font-medium text-ink-faint">({l.detail})</span>}
                </span>
                <span className={cx("tnum shrink-0 font-medium", l.amount < 0 && "text-ok")}>{rp(l.amount)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <Button size="sm" variant={paid ? "soft" : "outline"} className="flex-1" onClick={onPaid}>
              <Icon name="check" size={16} stroke={2.8} /> {paid ? "Paid ✓" : "Mark paid"}
            </Button>
            <Button size="sm" variant="outline" className="flex-1" onClick={onShare}>
              <Icon name="share" size={16} /> Send their bill
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function Poster({
  ref,
  bill,
  split,
  only,
}: {
  ref: React.Ref<HTMLDivElement>;
  bill: Bill;
  split: SplitResult;
  /** just this person's part, with every line priced */
  only?: string;
}) {
  const shares = only ? split.shares.filter((s) => s.person.id === only) : split.shares;
  return (
    <div ref={ref} style={{ width: 390 }} className="bg-[linear-gradient(160deg,#ffd9c4,#f3ebe0_55%,#e9e0f7)] p-5 font-sans text-ink">
      <div className="rounded-[28px] bg-paper p-6 shadow-[0_1px_2px_rgb(23_20_15/0.06),0_18px_40px_-20px_rgb(23_20_15/0.25)]">
        <div className="flex items-center justify-between">
          <span className="font-display text-[22px] leading-none">
            Bagi<span className="text-brand italic">Bareng</span>
          </span>
          <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-medium text-ink-soft">
            {fmtDate(bill.createdAt)}
          </span>
        </div>
        <div className="mt-6 text-[12.5px] text-ink-faint">
          {bill.title || "The bill"} · {only ? "your part" : <>here&apos;s the damage</>}
        </div>
        <div className="tnum mt-1 font-display text-[40px] leading-none">
          {rp(only ? (shares[0]?.total ?? 0) : split.grandTotal)}
        </div>
        <div className="my-5 border-t border-dashed border-ink/15" />
        <div className="space-y-2.5">
          {shares.map((s) => (
            <div key={s.person.id} className="rounded-2xl px-3 py-3" style={{ background: s.person.color + "1c" }}>
              <div className="flex items-center gap-2.5">
                <Avatar person={s.person} size={36} />
                <span className="flex-1 font-semibold">
                  {s.person.name}
                  {bill.paid[s.person.id] && " ✅"}
                </span>
                <span className="tnum font-display text-[20px] leading-none">{rp(s.total)}</span>
              </div>
              {only ? (
                <ul className="mt-2 space-y-1 pl-[46px] text-[12px] leading-snug">
                  {s.lines.map((l, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span className={l.kind === "item" ? "" : "text-ink-faint"}>
                        {l.label}
                        {l.detail && <span className="text-ink-faint"> ({l.detail})</span>}
                      </span>
                      <span className="tnum shrink-0 font-medium">{rp(l.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-1 pl-[46px] text-[11.5px] leading-snug text-ink-faint">
                  {s.lines.filter((l) => l.kind === "item").map((l) => l.label + (l.detail ? ` (${l.detail})` : "")).join(", ")}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 text-center text-[11px] font-medium tracking-[0.02em] text-ink-faint">
        {only ? "pls send when u can, ty 🫶" : "pay up, no cap 🫶"} · split with BagiBareng
      </div>
    </div>
  );
}

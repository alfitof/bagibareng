"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { computeSplit, shareText, type PersonShare, type SplitResult } from "@/lib/split";
import { fmtDate, rp } from "@/lib/format";
import type { Bill } from "@/lib/types";
import Confetti from "../Confetti";
import Mascot from "../Mascot";
import { Avatar, BottomBar, Button, Card, Icon, Sheet, TopBar, cx } from "../ui";

export default function ResultScreen() {
  const { bill, update, go, closeBill, saveToHistory } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);
  const [fallback, setFallback] = useState<string | null>(null);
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

  /**
   * The OS share sheet (iOS / Android / Windows / macOS Safari). navigator.share only
   * exists on HTTPS (or localhost) — over plain http on the LAN, and on browsers without
   * Web Share, our own share sheet opens instead.
   */
  const shareTextOf = async (only?: string) => {
    const text = shareText(bill, split, only);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // user closed the sheet
      }
    }
    setFallback(text);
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
      <div className="space-y-3.5 px-4 pt-1">
        {/* hero receipt */}
        <div className="relative animate-rise">
          <div className="zigzag rounded-t-[26px] bg-ink p-5 text-white">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-white/60">
                  {bill.title || "Untitled split"} · {fmtDate(bill.createdAt)}
                </div>
                <div className="tnum mt-1 font-display text-[clamp(28px,9vw,40px)] leading-none font-extrabold whitespace-nowrap">
                  {rp(split.grandTotal)}
                </div>
              </div>
              <Mascot size={64} mood={allPaid ? "party" : "happy"} className="-mt-2 -mr-1 shrink-0" />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] font-bold">
              <span className="rounded-full bg-white/12 px-2.5 py-1">{bill.people.length} ppl</span>
              <span className="rounded-full bg-white/12 px-2.5 py-1">{bill.items.length} item{bill.items.length === 1 ? "" : "s"}</span>
              {printed != null && (
                <span className={cx("rounded-full px-2.5 py-1 text-ink", matches ? "bg-[#7CF0B5]" : "bg-[#FFD23F]")}>
                  {matches ? "✓ matches the receipt" : `receipt says ${rp(printed)}`}
                </span>
              )}
              {paidCount > 0 && (
                <span className="rounded-full bg-white/12 px-2.5 py-1">
                  {paidCount}/{bill.people.length} paid
                </span>
              )}
            </div>
          </div>
        </div>

        {split.unassignedTotal !== 0 && (
          <div className="rounded-2xl border-2 border-warn/40 bg-warn-soft px-4 py-3 text-[13.5px] font-semibold text-warn">
            {rp(split.unassignedTotal)} is still unclaimed 👻{" "}
            <button className="font-extrabold underline" onClick={() => go("assign")}>Fix it</button>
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

        <p className="px-3 pt-1 text-center text-[12px] leading-relaxed text-ink-faint">
          Tax, service & discounts are split by what each person ate. Rounding is handled so it
          adds up to exactly {rp(split.grandTotal - split.unassignedTotal)}. Math ain&apos;t mathing? impossible.
        </p>
      </div>

      <BottomBar>
        <div className="flex gap-2.5">
          <Button variant="outline" size="lg" className="w-14 shrink-0 px-0" onClick={() => shareTextOf()} aria-label="Share as text">
            <Icon name="text" />
          </Button>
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

      <ShareSheet
        text={fallback}
        onClose={() => setFallback(null)}
        onCopied={() => {
          setFallback(null);
          flash("Copied! Paste it in the chat 📋");
        }}
      />

      {toast && (
        <div className="fixed inset-x-0 bottom-28 z-50 flex justify-center px-4">
          <div className="animate-pop rounded-full border-2 border-ink bg-[#FFD23F] px-4 py-2.5 text-[14px] font-extrabold shadow-[3px_3px_0_var(--color-ink)]">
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
      style={{ animationDelay: `${delay}ms`, background: person.color + "1f" }}
    >
      <button onClick={onToggle} className="flex w-full items-center gap-3 p-4 pt-[18px] text-left">
        <span className="relative">
          <Avatar person={person} size={54} ring="#231c18" />
          {crown && (
            <span className="absolute -top-1.5 -left-1 flex h-6 w-6 -rotate-12 items-center justify-center rounded-full border-2 border-ink bg-[#FFD23F] text-[12px]">
              👑
            </span>
          )}
          {paid && (
            <span className="absolute -right-1 -bottom-1 flex h-6 w-6 animate-jelly items-center justify-center rounded-full border-2 border-ink bg-ok text-white">
              <Icon name="check" size={13} stroke={3.4} />
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-extrabold">{person.name}</div>
          <div className="truncate text-[12.5px] font-semibold text-ink-soft">
            {paid ? (
              <span className="text-ok">paid up ✨</span>
            ) : crown ? (
              <span className="text-[#B7791F]">main character</span>
            ) : (
              `${items} item${items === 1 ? "" : "s"} · tap to peek`
            )}
          </div>
        </div>
        <div className={cx("tnum shrink-0 font-display text-[20px] font-extrabold", paid && "text-ink-faint line-through decoration-[3px]")}>
          {rp(total)}
        </div>
      </button>
      {open && (
        <div className="animate-fade border-t-2 border-dashed border-ink/20 px-4 pt-3 pb-4">
          <ul className="space-y-1.5">
            {lines.map((l, i) => (
              <li key={i} className="flex justify-between gap-3 text-[13.5px]">
                <span className={cx("min-w-0", l.kind === "adjustment" ? "text-ink-soft" : "font-semibold")}>
                  {l.label}
                  {l.detail && <span className="ml-1 text-[12px] font-medium text-ink-faint">({l.detail})</span>}
                </span>
                <span className={cx("tnum shrink-0 font-bold", l.amount < 0 && "text-ok")}>{rp(l.amount)}</span>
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
    <div ref={ref} style={{ width: 390 }} className="bg-[#FFE8DC] p-5 font-sans text-ink">
      <div className="rounded-[26px] border-[3px] border-ink bg-paper p-5 shadow-[5px_5px_0_#231c18]">
        <div className="flex items-center justify-between">
          <span className="font-display text-[19px] font-extrabold">
            Bagi<span className="text-brand">Bareng</span>
          </span>
          <span className="rounded-full border-2 border-ink bg-[#FFD23F] px-2 py-0.5 text-[11px] font-extrabold">
            {fmtDate(bill.createdAt)}
          </span>
        </div>
        <div className="mt-3 text-[13px] font-semibold text-ink-soft">
          {bill.title || "The bill"} · {only ? "your part" : <>here&apos;s the damage</>}
        </div>
        <div className="tnum font-display text-[34px] font-extrabold">
          {rp(only ? (shares[0]?.total ?? 0) : split.grandTotal)}
        </div>
        <div className="my-4 border-t-[3px] border-dashed border-ink/20" />
        <div className="space-y-3">
          {shares.map((s) => (
            <div key={s.person.id} className="rounded-2xl border-2 border-ink px-3 py-2.5" style={{ background: s.person.color + "26" }}>
              <div className="flex items-center gap-2.5">
                <Avatar person={s.person} size={36} ring="#231c18" />
                <span className="flex-1 font-extrabold">
                  {s.person.name}
                  {bill.paid[s.person.id] && " ✅"}
                </span>
                <span className="tnum font-display text-[18px] font-extrabold">{rp(s.total)}</span>
              </div>
              {only ? (
                <ul className="mt-2 space-y-1 pl-[46px] text-[12px] leading-snug">
                  {s.lines.map((l, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span className={l.kind === "item" ? "font-semibold" : "text-ink-soft"}>
                        {l.label}
                        {l.detail && <span className="text-ink-faint"> ({l.detail})</span>}
                      </span>
                      <span className="tnum shrink-0 font-bold">{rp(l.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-1 pl-[46px] text-[11.5px] leading-snug text-ink-soft">
                  {s.lines.filter((l) => l.kind === "item").map((l) => l.label + (l.detail ? ` (${l.detail})` : "")).join(", ")}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 text-center text-[11.5px] font-bold text-ink-soft">
        {only ? "pls send when u can, ty 🫶" : "pay up, no cap 🫶"} · split with BagiBareng
      </div>
    </div>
  );
}

/** Our own share sheet, for browsers without the OS one (navigator.share). */
function ShareSheet({
  text,
  onClose,
  onCopied,
}: {
  text: string | null;
  onClose: () => void;
  onCopied: () => void;
}) {
  const t = encodeURIComponent(text ?? "");
  const targets = [
    { name: "WhatsApp", bg: "#25D366", emoji: "💬", href: `https://wa.me/?text=${t}` },
    { name: "Telegram", bg: "#29A9EB", emoji: "✈️", href: `https://t.me/share/url?url=%20&text=${t}` },
    { name: "Messages", bg: "#34C759", emoji: "📱", href: `sms:?&body=${t}` },
    { name: "Email", bg: "#FFB020", emoji: "✉️", href: `mailto:?subject=${encodeURIComponent("The damage 💸")}&body=${t}` },
  ];
  return (
    <Sheet open={text != null} onClose={onClose} title="Share it 📤">
      <div className="grid grid-cols-4 gap-3">
        {targets.map((x) => (
          <a
            key={x.name}
            href={x.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex flex-col items-center gap-1.5 active:scale-90"
          >
            <span
              className="flex h-14 w-14 items-center justify-center rounded-2xl border-[2.5px] border-ink text-[26px] shadow-[3px_3px_0_var(--color-ink)]"
              style={{ background: x.bg }}
            >
              {x.emoji}
            </span>
            <span className="text-[12px] font-bold">{x.name}</span>
          </a>
        ))}
      </div>
      <pre className="mt-5 max-h-[min(9rem,22dvh)] overflow-y-auto rounded-2xl border-2 border-ink/15 bg-cream/60 p-3 font-sans text-[12.5px] leading-snug whitespace-pre-wrap text-ink-soft">
        {text}
      </pre>
      <Button
        variant="outline"
        className="mt-4 w-full"
        onClick={async () => {
          await navigator.clipboard?.writeText(text ?? "").catch(() => {});
          onCopied();
        }}
      >
        <Icon name="copy" size={18} /> Copy text
      </Button>
    </Sheet>
  );
}

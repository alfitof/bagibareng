"use client";

import { useEffect, useRef, useState } from "react";
import { useStore, newBill } from "@/lib/store";
import { billTotal } from "@/lib/split";
import { fmtDate, rp } from "@/lib/format";
import type { Bill } from "@/lib/types";
import { ScanOverlay, useScan } from "../Scan";
import { preloadBon } from "../ScanStage";
import Mascot from "../Mascot";
import { Avatar, Button, Card, Icon, Portal, Sheet, TextInput, cx } from "../ui";

type Tab = "home" | "history";

const greeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return "Good morning ☀️";
  if (h >= 11 && h < 15) return "Lunch o'clock? 🍜";
  if (h >= 15 && h < 18) return "Snack break? 🧋";
  if (h >= 18 && h < 23) return "Dinner plans? 🌙";
  return "Late-night munchies? 🌚";
};

/** "Rp 1,2 jt" style for the stat tiles */
const short = (n: number) =>
  n >= 1_000_000
    ? `Rp ${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`
    : n >= 1_000
      ? `Rp ${Math.round(n / 1_000)}k`
      : rp(n);

export default function HomeScreen() {
  const { history, openFromHistory, removeFromHistory, startBill, token, setToken } = useStore();
  const scan = useScan();
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [photos, setPhotos] = useState<File[]>([]);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenDraft, setTokenDraft] = useState("");
  const [lastInput, setLastInput] = useState<{ files?: File[]; text?: string }>({});
  const previews = usePreviews(photos);
  useEffect(preloadBon, []);

  const addFiles = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    if (files.length) {
      setPhotos((p) => [...p, ...files].slice(0, 4));
      setTab("home");
    }
  };

  const process = (input: { files?: File[]; text?: string }) => {
    setLastInput(input);
    scan.run(input).then((ok) => {
      if (ok) {
        setPhotos([]);
        setPasteOpen(false);
        setPasteText("");
      }
    });
  };

  const totalSplit = history.reduce((s, b) => s + billTotal(b), 0);
  const squad = new Set(history.flatMap((b) => b.people.map((p) => p.name.toLowerCase()))).size;
  const openSettings = () => {
    setTokenDraft(token);
    setTokenOpen(true);
  };

  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+118px)]">
      {/* app header */}
      <header className="flex items-center gap-3 py-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pwa-192x192.png" alt="" className="h-11 w-11 drop-shadow-[0_2px_6px_rgba(35,28,24,0.18)]" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-ink-soft">{greeting()}</div>
          <div className="font-display text-[21px] leading-tight font-extrabold tracking-tight">
            {tab === "home" ? (
              <>
                Bagi<span className="text-brand">Bareng</span>
              </>
            ) : (
              "Past splits 🗂️"
            )}
          </div>
        </div>
        <button
          aria-label="Settings"
          onClick={openSettings}
          className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-ink bg-paper shadow-[2px_2px_0_var(--color-ink)] active:translate-x-px active:translate-y-px active:shadow-none"
        >
          <Icon name="settings" size={20} />
        </button>
      </header>

      {tab === "home" ? (
        <div className="mt-3 space-y-5">
          {photos.length > 0 ? (
            <PhotoTray
              previews={previews}
              count={photos.length}
              onClear={() => setPhotos([])}
              onRemove={(i) => setPhotos((p) => p.filter((_, j) => j !== i))}
              onAdd={() => galRef.current?.click()}
              onGo={() => process({ files: photos })}
            />
          ) : (
            /* hero card */
            <button
              onClick={() => camRef.current?.click()}
              className="sticker relative flex w-full animate-rise items-center overflow-hidden rounded-[28px] bg-gradient-to-br from-[#FF7A45] via-brand to-[#FF4F7B] p-5 text-left text-white transition-all duration-100 active:translate-x-[3px] active:translate-y-[3px] active:shadow-[1px_1px_0_var(--color-ink)]"
            >
              <span className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/15" />
              <span className="pointer-events-none absolute -bottom-14 left-1/3 h-32 w-32 rounded-full bg-[#FFD23F]/25" />
              <span className="relative z-10 min-w-0 flex-1">
                <span className="block font-display text-[23px] leading-[1.05] font-extrabold">
                  Split the bill,
                  <br />
                  not the friendship.
                </span>
                <span className="mt-1.5 block text-[13px] font-medium text-white/90">
                  Snap it, we do the math 🧮
                </span>
                <span className="mt-3.5 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-[#FFD23F] py-1.5 pr-4 pl-2 text-[14px] font-extrabold text-ink shadow-[2px_2px_0_var(--color-ink)]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white">
                    <Icon name="camera" size={16} />
                  </span>
                  Scan receipt
                </span>
              </span>
              <span className="relative -my-2 -mr-2 shrink-0">
                <span className="absolute -top-1 -left-3 z-10 animate-float text-[22px]" style={{ "--r": "-12deg" } as React.CSSProperties}>
                  🧋
                </span>
                <span className="absolute right-0 -bottom-1 z-10 animate-float text-[22px] [animation-delay:-2s]" style={{ "--r": "10deg" } as React.CSSProperties}>
                  💸
                </span>
                <Mascot size={96} mood="happy" />
              </span>
            </button>
          )}

          {/* quick actions */}
          <section>
            <SectionTitle>Start a split</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <QuickAction icon="image" label="Gallery" bg="#C9B5FF" onClick={() => galRef.current?.click()} />
              <QuickAction icon="text" label="Paste text" bg="#9FE6C4" onClick={() => setPasteOpen(true)} />
            </div>
            <button
              onClick={() => startBill(newBill())}
              className="mt-2 h-11 w-full rounded-2xl text-[14px] font-bold text-ink-soft underline decoration-dashed underline-offset-4 active:bg-black/5"
            >
              or type it in manually like it&apos;s 2015 →
            </button>
          </section>

          {/* stats */}
          {history.length > 0 && (
            <section className="grid grid-cols-3 gap-3">
              <Stat label="Splits" value={String(history.length)} emoji="🧾" />
              <Stat label="Split total" value={short(totalSplit)} emoji="💰" />
              <Stat label="Squad" value={String(squad)} emoji="👯" />
            </section>
          )}

          {/* recent */}
          <section>
            <SectionTitle
              action={
                history.length > 3 ? (
                  <button className="text-[13px] font-extrabold text-brand" onClick={() => setTab("history")}>
                    See all →
                  </button>
                ) : undefined
              }
            >
              Recent splits
            </SectionTitle>
            {history.length === 0 ? (
              <EmptyHistory />
            ) : (
              <div className="space-y-3">
                {history.slice(0, 3).map((b) => (
                  <HistoryRow key={b.id} bill={b} onOpen={() => openFromHistory(b.id)} onDelete={() => removeFromHistory(b.id)} />
                ))}
              </div>
            )}
          </section>

          <div className="rounded-[22px] border-2 border-dashed border-ink/20 bg-[#FFF3C4]/70 p-4">
            <div className="mb-1 text-[12px] font-extrabold tracking-wide uppercase">💡 Pro tips</div>
            <p className="text-[13px] leading-snug text-ink-soft">
              Lay it flat, good lighting, every line down to TOTAL in frame. Then look for the
              ✓ <b className="text-ink">matches the receipt</b> badge.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-5">
          {history.length > 0 && (
            <section className="grid grid-cols-3 gap-3">
              <Stat label="Splits" value={String(history.length)} emoji="🧾" />
              <Stat label="Split total" value={short(totalSplit)} emoji="💰" />
              <Stat label="Squad" value={String(squad)} emoji="👯" />
            </section>
          )}
          {history.length === 0 ? (
            <EmptyHistory />
          ) : (
            <div className="space-y-3">
              {history.map((b) => (
                <HistoryRow key={b.id} bill={b} onOpen={() => openFromHistory(b.id)} onDelete={() => removeFromHistory(b.id)} />
              ))}
            </div>
          )}
        </div>
      )}

      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      <input ref={galRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />

      <TabBar tab={tab} onTab={setTab} onScan={() => camRef.current?.click()} />

      <Sheet open={pasteOpen} onClose={() => setPasteOpen(false)} title="Paste receipt text 📋">
        <p className="mb-3 text-[13.5px] text-ink-soft">
          From an e-receipt, email or delivery app. The AI will clean it up.
        </p>
        <textarea
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          rows={9}
          placeholder={"Nasi Goreng  2x  50.000\nEs Teh       2x  10.000\nPPN 11%           6.600\nTOTAL            66.600"}
          className="w-full rounded-2xl border-2 border-ink/15 bg-paper p-4 font-mono text-[14px] outline-none focus:border-brand"
        />
        <Button size="lg" className="mt-3 w-full" disabled={!pasteText.trim()} onClick={() => process({ text: pasteText })}>
          <Icon name="sparkle" size={20} /> Glow it up with AI
        </Button>
      </Sheet>

      <Sheet open={tokenOpen} onClose={() => setTokenOpen(false)} title="Settings ⚙️">
        <label className="mb-1.5 block text-[13px] font-bold text-ink-soft">App token</label>
        <TextInput
          value={tokenDraft}
          onChange={(e) => setTokenDraft(e.target.value)}
          placeholder="Leave empty if the server doesn't use one"
          autoComplete="off"
        />
        <p className="mt-2 text-[12.5px] text-ink-soft">
          Only needed if the server sets <code>APP_TOKEN</code>. Stays on this device.
        </p>
        <Button className="mt-4 w-full" onClick={() => { setToken(tokenDraft.trim()); setTokenOpen(false); }}>
          Save
        </Button>
      </Sheet>

      <ScanOverlay
        state={scan.state}
        onClose={scan.reset}
        onRetry={() => process(lastInput)}
        onToken={() => { scan.reset(); openSettings(); }}
        onManual={() => { scan.reset(); startBill(newBill()); }}
      />
    </div>
  );
}

/** floating app tab bar: Home · big Scan button · History */
function TabBar({ tab, onTab, onScan }: { tab: Tab; onTab: (t: Tab) => void; onScan: () => void }) {
  const item = (t: Tab, icon: string, label: string) => (
    <button
      onClick={() => onTab(t)}
      className={cx(
        "relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-extrabold transition",
        tab === t ? "text-ink" : "text-ink/40",
      )}
    >
      {tab === t && <span className="absolute inset-0 animate-pop rounded-2xl bg-brand-soft" />}
      <Icon name={icon} size={22} stroke={tab === t ? 2.4 : 2} className="relative" />
      <span className="relative">{label}</span>
    </button>
  );
  return (
    <Portal>
      <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[480px] px-4 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <div className="flex items-center rounded-[26px] border-[2.5px] border-ink bg-paper/95 p-1.5 shadow-[4px_4px_0_var(--color-ink)] backdrop-blur-xl">
          {item("home", "home", "Home")}
          <div className="flex w-[84px] shrink-0 justify-center">
            <button
              onClick={onScan}
              aria-label="Scan receipt"
              className="shine -mt-9 flex h-16 w-16 items-center justify-center rounded-[22px] border-[2.5px] border-ink bg-gradient-to-br from-[#FF7A45] via-brand to-[#FF4F7B] text-white shadow-[3px_3px_0_var(--color-ink)] transition-all duration-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--color-ink)]"
            >
              <Icon name="camera" size={28} stroke={2.4} />
            </button>
          </div>
          {item("history", "receipt", "History")}
        </div>
      </nav>
    </Portal>
  );
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between">
      <h2 className="font-display text-[17px] font-extrabold">{children}</h2>
      {action}
    </div>
  );
}

function QuickAction({ icon, label, bg, onClick }: { icon: string; label: string; bg: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="sticker flex flex-col items-center gap-2 rounded-[22px] bg-paper px-2 py-3.5 transition-all duration-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--color-ink)]"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-ink" style={{ background: bg }}>
        <Icon name={icon} size={21} />
      </span>
      <span className="text-[13px] font-extrabold">{label}</span>
    </button>
  );
}

function Stat({ label, value, emoji }: { label: string; value: string; emoji: string }) {
  return (
    <div className="rounded-[20px] border-2 border-ink/10 bg-paper/80 px-3 py-2.5">
      <div className="text-[18px]">{emoji}</div>
      <div className="tnum mt-0.5 truncate font-display text-[17px] font-extrabold">{value}</div>
      <div className="text-[11.5px] font-semibold text-ink-soft">{label}</div>
    </div>
  );
}

function HistoryRow({ bill, onOpen, onDelete }: { bill: Bill; onOpen: () => void; onDelete: () => void }) {
  const allPaid = bill.people.length > 0 && bill.people.every((p) => bill.paid[p.id]);
  return (
    <Card className="flex items-center gap-2 py-3 pr-2 pl-4 active:translate-x-[2px] active:translate-y-[2px]" onClick={onOpen}>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[15.5px] font-extrabold">{bill.title || "Untitled split"}</span>
          <span className="tnum shrink-0 text-[15px] font-extrabold">{rp(billTotal(bill))}</span>
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <div className="flex shrink-0 -space-x-2">
            {bill.people.slice(0, 4).map((p) => (
              <Avatar key={p.id} person={p} size={24} ring="#fff" />
            ))}
          </div>
          <span className="truncate text-[12.5px] font-semibold text-ink-soft">
            {fmtDate(bill.createdAt)} · {bill.people.length} ppl
            {allPaid && " · all paid ✅"}
          </span>
        </div>
      </div>
      <button
        aria-label="Delete"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-faint active:bg-black/5"
      >
        <Icon name="trash" size={17} />
      </button>
    </Card>
  );
}

function EmptyHistory() {
  return (
    <div className="flex flex-col items-center rounded-[24px] border-2 border-dashed border-ink/15 px-6 py-7 text-center">
      <Mascot size={70} mood="thinking" />
      <p className="mt-2 font-display text-[16px] font-extrabold">No splits yet</p>
      <p className="mt-0.5 text-[13px] text-ink-soft">Your wallet is safe… for now 👀</p>
    </div>
  );
}

function PhotoTray({
  previews,
  count,
  onClear,
  onRemove,
  onAdd,
  onGo,
}: {
  previews: string[];
  count: number;
  onClear: () => void;
  onRemove: (i: number) => void;
  onAdd: () => void;
  onGo: () => void;
}) {
  return (
    <Card className="animate-rise p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="font-bold">
          {count} pic{count > 1 && "s"} <span className="font-medium text-ink-soft">· top of receipt first</span>
        </div>
        <button className="text-[13px] font-bold text-ink-soft" onClick={onClear}>
          Clear
        </button>
      </div>
      <div className="flex gap-2.5 overflow-x-auto px-1 pt-1 pb-2">
        {previews.map((src, i) => (
          <div key={src} className="relative h-36 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-ink bg-cream" style={{ rotate: `${i % 2 ? 2 : -2}deg` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="h-full w-full object-cover" />
            <span className="absolute top-1 left-1 rounded-full bg-ink px-1.5 text-[11px] font-bold text-white">{i + 1}</span>
            <button
              aria-label="Remove pic"
              onClick={() => onRemove(i)}
              className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"
            >
              <Icon name="close" size={12} stroke={3} />
            </button>
          </div>
        ))}
        {count < 4 && (
          <button
            onClick={onAdd}
            className="flex h-36 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink/30 text-[12px] font-bold text-ink-soft"
          >
            <Icon name="plus" />
            Next part
          </button>
        )}
      </div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
        Long receipt? Shoot it in parts, a bit of overlap is fine.
      </p>
      <Button size="lg" className="mt-4 w-full" onClick={onGo}>
        <Icon name="sparkle" size={20} /> Let&apos;s gooo
      </Button>
    </Card>
  );
}

function usePreviews(files: File[]) {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const u = files.map((f) => URL.createObjectURL(f));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrls(u);
    return () => u.forEach(URL.revokeObjectURL);
  }, [files]);
  return urls;
}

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

  const stats = history.length > 0 && (
    <section className="grid animate-rise grid-cols-3 gap-2.5 [animation-delay:80ms]">
      <Stat label="Splits" value={String(history.length)} tint="bg-peach" />
      <Stat label="Split total" value={short(totalSplit)} tint="bg-butter" />
      <Stat label="Squad" value={String(squad)} tint="bg-lilac" />
    </section>
  );

  return (
    <div className="px-5 pt-[calc(env(safe-area-inset-top)+14px)] pb-[calc(env(safe-area-inset-bottom)+124px)]">
      {/* app header */}
      <header className="flex items-center gap-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium text-ink-soft">{greeting()}</div>
          <div className="mt-0.5 font-display text-[32px] leading-[1.05]">
            {tab === "home" ? (
              <>
                Bagi<span className="text-brand italic">Bareng</span>
              </>
            ) : (
              "Past splits 🗂️"
            )}
          </div>
        </div>
        <button
          aria-label="Settings"
          onClick={openSettings}
          className="surface flex h-11 w-11 items-center justify-center rounded-full text-ink-soft active:scale-95"
        >
          <Icon name="settings" size={19} stroke={1.8} />
        </button>
      </header>

      {tab === "home" ? (
        <div className="mt-5 space-y-7">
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
              className="ink-surface ink-edge relative flex w-full animate-rise items-end overflow-hidden rounded-[30px] p-6 text-left transition-transform duration-150 active:scale-[0.985]"
            >
              <span className="relative z-10 min-w-0 flex-1">
                <span className="eyebrow block text-white/45">Scan · split · settle</span>
                <span className="mt-3 block font-display text-[27px] leading-[1.08]">
                  Split the bill,
                  <br />
                  <span className="text-[#FFB596] italic">not the friendship.</span>
                </span>
                <span className="mt-2.5 block text-[13.5px] text-white/60">Snap it, we do the math 🧮</span>
                <span className="mt-6 inline-flex h-11 items-center gap-2.5 rounded-full bg-white pr-5 pl-1.5 text-[14.5px] font-semibold text-ink shadow-[0_10px_24px_-10px_rgb(0_0_0/0.6)]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-white">
                    <Icon name="camera" size={16} />
                  </span>
                  Scan receipt
                </span>
              </span>
              <span className="relative -mr-2 -mb-3 shrink-0 self-end">
                <Mascot size={92} mood="happy" line="#E9E2D8" />
              </span>
            </button>
          )}

          {/* quick actions */}
          <section className="animate-rise [animation-delay:40ms]">
            <SectionTitle>Start a split</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <QuickAction icon="image" label="Gallery" hint="Pick receipt photos" tint="bg-sky" onClick={() => galRef.current?.click()} />
              <QuickAction icon="text" label="Paste text" hint="E-receipt or email" tint="bg-sage" onClick={() => setPasteOpen(true)} />
            </div>
            <button
              onClick={() => startBill(newBill())}
              className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-[13.5px] font-medium text-ink-soft active:bg-black/5"
            >
              or type it in manually like it&apos;s 2015
              <span aria-hidden>→</span>
            </button>
          </section>

          {stats}

          {/* recent */}
          <section className="animate-rise [animation-delay:120ms]">
            <SectionTitle
              action={
                history.length > 3 ? (
                  <button className="text-[13px] font-semibold text-ink-soft active:opacity-60" onClick={() => setTab("history")}>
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
              <HistoryList bills={history.slice(0, 3)} onOpen={openFromHistory} onDelete={removeFromHistory} />
            )}
          </section>

          <div className="flex gap-3 rounded-[22px] bg-butter/70 p-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-[#B7791F]">
              <Icon name="sparkle" size={15} />
            </span>
            <div>
              <div className="eyebrow mb-1 text-[#9A6A12]">💡 Pro tips</div>
              <p className="text-[13px] leading-relaxed text-ink/70">
                Lay it flat, good lighting, every line down to TOTAL in frame. Then look for the
                ✓ <b className="font-semibold text-ink">matches the receipt</b> badge.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {stats}
          {history.length === 0 ? (
            <EmptyHistory />
          ) : (
            <HistoryList bills={history} onOpen={openFromHistory} onDelete={removeFromHistory} />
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
          className="w-full rounded-2xl border border-line bg-cream/50 p-4 font-mono text-[13.5px] outline-none focus:border-ink/40 focus:bg-paper"
        />
        <Button size="lg" variant="dark" className="mt-3 w-full" disabled={!pasteText.trim()} onClick={() => process({ text: pasteText })}>
          <Icon name="sparkle" size={18} /> Glow it up with AI
        </Button>
      </Sheet>

      <Sheet open={tokenOpen} onClose={() => setTokenOpen(false)} title="Settings ⚙️">
        <label className="eyebrow mb-2 block">App token</label>
        <TextInput
          value={tokenDraft}
          onChange={(e) => setTokenDraft(e.target.value)}
          placeholder="Leave empty if the server doesn't use one"
          autoComplete="off"
        />
        <p className="mt-2 text-[12.5px] text-ink-soft">
          Only needed if the server sets <code>APP_TOKEN</code>. Stays on this device.
        </p>
        <Button variant="dark" className="mt-4 w-full" onClick={() => { setToken(tokenDraft.trim()); setTokenOpen(false); }}>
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

/** floating glass tab bar: Home · Scan · History */
function TabBar({ tab, onTab, onScan }: { tab: Tab; onTab: (t: Tab) => void; onScan: () => void }) {
  const item = (t: Tab, icon: string, label: string) => (
    <button
      onClick={() => onTab(t)}
      className={cx(
        "relative flex flex-1 flex-col items-center gap-1 py-2 text-[10.5px] font-semibold tracking-[0.04em] transition-colors",
        tab === t ? "text-ink" : "text-ink/35",
      )}
    >
      <Icon name={icon} size={21} stroke={tab === t ? 2 : 1.7} />
      <span>{label}</span>
      <span
        className={cx(
          "absolute bottom-0 h-1 w-1 rounded-full bg-brand transition-opacity",
          tab === t ? "opacity-100" : "opacity-0",
        )}
      />
    </button>
  );
  return (
    <Portal>
      <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[480px] px-5 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <div className="flex items-center rounded-full border border-white/70 bg-white/75 p-1.5 shadow-[0_1px_2px_rgb(23_20_15/0.06),0_20px_44px_-18px_rgb(23_20_15/0.35)] backdrop-blur-2xl backdrop-saturate-150">
          {item("home", "home", "Home")}
          <div className="flex w-[84px] shrink-0 justify-center">
            <button
              onClick={onScan}
              aria-label="Scan receipt"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_12px_24px_-10px_rgb(23_20_15/0.7)] transition-transform duration-150 active:scale-95"
            >
              <Icon name="camera" size={24} stroke={1.9} />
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
    <div className="mb-3 flex items-baseline justify-between px-0.5">
      <h2 className="font-display text-[22px] leading-none">{children}</h2>
      {action}
    </div>
  );
}

function QuickAction({ icon, label, hint, tint, onClick }: { icon: string; label: string; hint: string; tint: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cx("flex flex-col items-start gap-5 rounded-[22px] p-4 text-left transition-transform duration-150 active:scale-[0.97]", tint)}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-ink shadow-[0_2px_6px_rgb(23_20_15/0.08)]">
        <Icon name={icon} size={19} stroke={1.8} />
      </span>
      <span>
        <span className="block text-[14.5px] font-semibold">{label}</span>
        <span className="block text-[12px] text-ink/55">{hint}</span>
      </span>
    </button>
  );
}

function Stat({ label, value, tint }: { label: string; value: string; tint: string }) {
  return (
    <div className={cx("min-w-0 rounded-[20px] px-3 py-3.5", tint)}>
      <div className="tnum font-display text-[19px] leading-none whitespace-nowrap">{value}</div>
      <div className="mt-1.5 text-[10.5px] font-semibold tracking-[0.06em] text-ink/50 uppercase">{label}</div>
    </div>
  );
}

function HistoryList({ bills, onOpen, onDelete }: { bills: Bill[]; onOpen: (id: string) => void; onDelete: (id: string) => void }) {
  return (
    <Card className="divide-y divide-line overflow-hidden">
      {bills.map((b) => (
        <HistoryRow key={b.id} bill={b} onOpen={() => onOpen(b.id)} onDelete={() => onDelete(b.id)} />
      ))}
    </Card>
  );
}

function HistoryRow({ bill, onOpen, onDelete }: { bill: Bill; onOpen: () => void; onDelete: () => void }) {
  const allPaid = bill.people.length > 0 && bill.people.every((p) => bill.paid[p.id]);
  return (
    <div className="flex items-center gap-1 py-3.5 pr-2 pl-4 active:bg-cream/60" onClick={onOpen}>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[15px] font-semibold">{bill.title || "Untitled split"}</span>
          <span className="tnum shrink-0 text-[15px] font-semibold">{rp(billTotal(bill))}</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <div className="flex shrink-0 -space-x-1.5">
            {bill.people.slice(0, 4).map((p) => (
              <Avatar key={p.id} person={p} size={22} ring="#fff" />
            ))}
          </div>
          <span className="truncate text-[12.5px] text-ink-faint">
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
        <Icon name="trash" size={16} stroke={1.8} />
      </button>
    </div>
  );
}

function EmptyHistory() {
  return (
    <div className="flex flex-col items-center rounded-[22px] border border-dashed border-ink/12 px-6 py-8 text-center">
      <Mascot size={64} mood="thinking" />
      <p className="mt-3 font-display text-[20px] leading-none">No splits yet</p>
      <p className="mt-1.5 text-[13px] text-ink-soft">Your wallet is safe… for now 👀</p>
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
    <Card className="animate-rise rounded-[28px] p-5">
      <div className="mb-4 flex items-baseline justify-between">
        <div>
          <span className="font-display text-[22px] leading-none">
            {count} pic{count > 1 && "s"}
          </span>
          <span className="ml-2 text-[12.5px] text-ink-faint">top of receipt first</span>
        </div>
        <button className="text-[13px] font-medium text-ink-soft active:opacity-60" onClick={onClear}>
          Clear
        </button>
      </div>
      <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
        {previews.map((src, i) => (
          <div key={src} className="relative h-36 w-24 shrink-0 overflow-hidden rounded-2xl bg-cream shadow-[0_8px_20px_-10px_rgb(23_20_15/0.4)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="h-full w-full object-cover" />
            <span className="absolute bottom-1.5 left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-black/55 px-1.5 text-[11px] font-semibold text-white backdrop-blur">
              {i + 1}
            </span>
            <button
              aria-label="Remove pic"
              onClick={() => onRemove(i)}
              className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur"
            >
              <Icon name="close" size={11} stroke={2.6} />
            </button>
          </div>
        ))}
        {count < 4 && (
          <button
            onClick={onAdd}
            className="flex h-36 w-24 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-ink/20 text-[12px] font-medium text-ink-soft active:bg-cream"
          >
            <Icon name="plus" size={20} stroke={1.8} />
            Next part
          </button>
        )}
      </div>
      <p className="mt-3 text-[12.5px] leading-relaxed text-ink-faint">
        Long receipt? Shoot it in parts, a bit of overlap is fine.
      </p>
      <Button size="lg" variant="dark" className="mt-4 w-full" onClick={onGo}>
        <Icon name="sparkle" size={18} /> Let&apos;s gooo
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

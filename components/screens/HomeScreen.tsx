"use client";

import { useEffect, useRef, useState } from "react";
import { useStore, newBill } from "@/lib/store";
import { billTotal } from "@/lib/split";
import { fmtDate, PERSON_COLORS, rp } from "@/lib/format";
import { ScanOverlay, useScan } from "../Scan";
import Mascot from "../Mascot";
import Buddy from "../Buddy";
import { Avatar, Button, Card, Icon, Sheet, TextInput } from "../ui";

// placed from the centre (where the mascot is), so they never slide behind it on narrow phones
const STICKERS = [
  { e: "🧋", c: "top-3 left-[calc(50%-138px)]", r: "-14deg", d: "0s" },
  { e: "🍜", c: "top-[88px] left-[calc(50%-160px)]", r: "10deg", d: "-1.2s" },
  { e: "💸", c: "top-3 left-[calc(50%+96px)]", r: "12deg", d: "-2.1s" },
  { e: "🍕", c: "top-[88px] left-[calc(50%+118px)]", r: "-8deg", d: "-3s" },
];

export default function HomeScreen() {
  const { history, openFromHistory, removeFromHistory, startBill, token, setToken } = useStore();
  const scan = useScan();
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenDraft, setTokenDraft] = useState("");
  const [lastInput, setLastInput] = useState<{ files?: File[]; text?: string }>({});
  const previews = usePreviews(photos);

  const addFiles = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    if (files.length) setPhotos((p) => [...p, ...files].slice(0, 4));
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

  return (
    <div className="pt-safe px-4">
      <header className="flex items-center justify-between pt-4">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pwa-64x64.png" alt="" className="h-9 w-9 -rotate-6" />
          <span className="font-display text-[22px] font-extrabold tracking-tight">
            Bagi<span className="text-brand">Bareng</span>
          </span>
        </div>
        <button
          aria-label="Settings"
          onClick={() => {
            setTokenDraft(token);
            setTokenOpen(true);
          }}
          className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-paper active:scale-90"
        >
          <Icon name="settings" size={20} />
        </button>
      </header>

      {/* hero */}
      <section className="relative mt-2 flex flex-col items-center overflow-x-clip pt-4 text-center">
        {STICKERS.map((s) => (
          <span
            key={s.e}
            className={`absolute z-10 text-[32px] leading-none drop-shadow-[2px_3px_0_rgba(35,28,24,0.25)] animate-float ${s.c}`}
            style={{ "--r": s.r, animationDelay: s.d } as React.CSSProperties}
          >
            {s.e}
          </span>
        ))}
        <Mascot size={118} mood="happy" />
        <h1 className="isolate mt-3 font-display text-[36px] leading-[1] font-extrabold tracking-tight">
          Split the bill,
          <br />
          <span className="relative inline-block">
            <span className="absolute inset-x-[-6px] bottom-1 -z-10 h-4 -rotate-1 rounded-full bg-[#FFD23F]" />
            not the friendship.
          </span>
        </h1>
        <p className="mt-3 max-w-[330px] text-[15px] leading-relaxed text-ink-soft">
          Snap the receipt, AI sorts the chaos, everyone pays <b className="text-ink">exactly</b> their
          share. Down to the last rupiah, no cap.
        </p>
        {/* buddy parade */}
        <div className="mt-4 flex -space-x-2.5">
          {PERSON_COLORS.slice(0, 6).map((c, i) => (
            <span key={c} className="animate-jelly" style={{ animationDelay: `${0.15 + i * 0.07}s` }}>
              <Buddy person={{ id: `hero${i}`, color: c, avatar: 101 + i * 37 }} size={42} ring="#231c18" />
            </span>
          ))}
        </div>
      </section>

      {photos.length === 0 ? (
        <section className="mt-6 grid animate-rise grid-cols-2 gap-3 [animation-delay:80ms]">
          <button
            onClick={() => camRef.current?.click()}
            className="shine sticker col-span-2 flex items-center gap-4 rounded-[26px] bg-brand p-5 text-left text-white transition-all duration-100 active:translate-x-[3px] active:translate-y-[3px] active:shadow-[1px_1px_0_var(--color-ink)]"
          >
            <span className="flex h-14 w-14 -rotate-6 items-center justify-center rounded-2xl border-[2.5px] border-ink bg-[#FFD23F] text-ink">
              <Icon name="camera" size={28} />
            </span>
            <span className="flex-1">
              <span className="block font-display text-[22px] leading-tight font-extrabold">Scan receipt</span>
              <span className="text-[13.5px] font-medium text-white/90">point, shoot, done ✨</span>
            </span>
            <Icon name="back" className="rotate-180" />
          </button>
          <Tile icon="image" title="From gallery" sub="long receipt? up to 4 pics" bg="#C9B5FF" onClick={() => galRef.current?.click()} />
          <Tile icon="text" title="Paste text" sub="e-receipts hit different" bg="#9FE6C4" onClick={() => setPasteOpen(true)} />
          <button
            onClick={() => startBill(newBill())}
            className="col-span-2 h-12 rounded-2xl text-[14px] font-bold text-ink-soft underline decoration-dashed underline-offset-4 active:bg-black/5"
          >
            or type it in manually like it&apos;s 2015 →
          </button>
        </section>
      ) : (
        <Card className="mt-6 animate-rise p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="font-bold">
              {photos.length} pic{photos.length > 1 && "s"}{" "}
              <span className="font-medium text-ink-soft">· top of receipt first</span>
            </div>
            <button className="text-[13px] font-bold text-ink-soft" onClick={() => setPhotos([])}>
              Clear
            </button>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {previews.map((src, i) => (
              <div key={src} className="relative h-36 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-ink bg-cream" style={{ rotate: `${i % 2 ? 2 : -2}deg` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
                <span className="absolute top-1 left-1 rounded-full bg-ink px-1.5 text-[11px] font-bold text-white">{i + 1}</span>
                <button
                  aria-label="Remove pic"
                  onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                  className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"
                >
                  <Icon name="close" size={12} stroke={3} />
                </button>
              </div>
            ))}
            {photos.length < 4 && (
              <button
                onClick={() => galRef.current?.click()}
                className="flex h-36 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink/30 text-[12px] font-bold text-ink-soft"
              >
                <Icon name="plus" />
                Next part
              </button>
            )}
          </div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
            Receipt longer than your attention span? Shoot it in parts, a bit of overlap is fine.
          </p>
          <Button size="lg" className="mt-4 w-full" onClick={() => process({ files: photos })}>
            <Icon name="sparkle" size={20} /> Let&apos;s gooo
          </Button>
        </Card>
      )}

      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      <input ref={galRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />

      <div className="mt-6 rotate-[-1deg] rounded-[22px] border-2 border-dashed border-ink/25 bg-[#FFF3C4]/80 p-4">
        <div className="mb-1.5 text-[13px] font-extrabold tracking-wide uppercase">💡 pro tips for max accuracy</div>
        <ul className="space-y-1 text-[13.5px] leading-snug text-ink-soft">
          <li>• lay it flat, shoot from above, good lighting</li>
          <li>• every line down to TOTAL in the frame</li>
          <li>• look for the ✓ <b className="text-ink">matches the receipt</b> badge after</li>
        </ul>
      </div>

      {history.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-[20px] font-extrabold">Past splits 🗂️</h2>
          <div className="space-y-3">
            {history.map((b) => (
              <Card key={b.id} className="flex items-center gap-3 p-3.5 active:translate-x-[2px] active:translate-y-[2px]" onClick={() => openFromHistory(b.id)}>
                <div className="flex -space-x-3">
                  {b.people.slice(0, 3).map((p) => (
                    <Avatar key={p.id} person={p} size={34} ring="#fff" />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{b.title || "Untitled split"}</div>
                  <div className="text-[12.5px] text-ink-soft">
                    {fmtDate(b.createdAt)} · {b.people.length} ppl
                    {b.people.length > 0 && b.people.every((p) => b.paid[p.id]) && " · all paid ✅"}
                  </div>
                </div>
                <div className="tnum text-right text-[15px] font-extrabold">{rp(billTotal(b))}</div>
                <button
                  aria-label="Delete"
                  onClick={(e) => { e.stopPropagation(); removeFromHistory(b.id); }}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-ink-faint active:bg-black/5"
                >
                  <Icon name="trash" size={17} />
                </button>
              </Card>
            ))}
          </div>
        </section>
      )}
      <div className="h-12" />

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
        onToken={() => { scan.reset(); setTokenDraft(token); setTokenOpen(true); }}
        onManual={() => { scan.reset(); startBill(newBill()); }}
      />
    </div>
  );
}

function Tile({ icon, title, sub, bg, onClick }: { icon: string; title: string; sub: string; bg: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="sticker flex flex-col items-start gap-3 rounded-[22px] bg-paper p-4 text-left transition-all duration-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--color-ink)]"
    >
      <span className="flex h-11 w-11 rotate-3 items-center justify-center rounded-xl border-2 border-ink" style={{ background: bg }}>
        <Icon name={icon} size={21} />
      </span>
      <span>
        <span className="block text-[16px] font-extrabold">{title}</span>
        <span className="text-[12.5px] leading-snug text-ink-soft">{sub}</span>
      </span>
    </button>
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

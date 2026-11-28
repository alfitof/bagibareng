"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Bill, Person, Step, TidyResult } from "./types";
import { PERSON_COLORS, uid } from "./format";

const K = {
  draft: "bagibareng:draft",
  history: "bagibareng:history",
  friends: "bagibareng:friends",
  token: "bagibareng:token",
};

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

export const newBill = (): Bill => ({
  id: uid(),
  title: "",
  createdAt: new Date().toISOString(),
  step: "review",
  rawText: "",
  items: [],
  adjustments: [],
  check: { printedTotal: null, printedSubtotal: null, warnings: [] },
  people: [],
  assignments: {},
  paid: {},
});

/** AI result → items/adjustments of a bill (keeps people & title) */
export function applyTidy(bill: Bill, r: TidyResult, rawText: string): Bill {
  return {
    ...bill,
    title: bill.title || r.merchant,
    rawText,
    items: r.items.map((i) => ({ id: uid(), ...i })),
    adjustments: r.adjustments.map((a) => ({
      id: uid(),
      label: a.label,
      type: a.type,
      amount: a.amount,
      // keep the printed amount; percent only labels it (avoids rounding drift)
      percent: undefined,
      split: a.type === "delivery" ? ("equal" as const) : ("proportional" as const),
    })),
    check: {
      printedTotal: r.printedTotal,
      printedSubtotal: r.printedSubtotal,
      warnings: r.warnings,
    },
    assignments: {},
  };
}

interface Store {
  ready: boolean;
  bill: Bill | null;
  history: Bill[];
  friends: string[];
  token: string;
  setToken: (t: string) => void;
  startBill: (b?: Bill) => void;
  update: (patch: Partial<Bill> | ((b: Bill) => Partial<Bill>)) => void;
  go: (step: Step) => void;
  closeBill: () => void;
  saveToHistory: () => void;
  openFromHistory: (id: string) => void;
  removeFromHistory: (id: string) => void;
  addPerson: (name: string) => void;
  rerollAvatar: (personId: string) => void;
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [bill, setBill] = useState<Bill | null>(null);
  const [history, setHistory] = useState<Bill[]>([]);
  const [friends, setFriends] = useState<string[]>([]);
  const [token, setTokenState] = useState("");

  useEffect(() => {
    // localStorage only exists in the browser: hydrate once after mount
    /* eslint-disable react-hooks/set-state-in-effect */
    setBill(read<Bill | null>(K.draft, null));
    setHistory(read<Bill[]>(K.history, []));
    setFriends(read<string[]>(K.friends, []));
    setTokenState(read<string>(K.token, ""));
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (ready) write(K.draft, bill);
  }, [bill, ready]);
  useEffect(() => {
    if (ready) write(K.history, history);
  }, [history, ready]);
  useEffect(() => {
    if (ready) write(K.friends, friends);
  }, [friends, ready]);

  const update = useCallback<Store["update"]>((patch) => {
    setBill((b) =>
      b ? { ...b, ...(typeof patch === "function" ? patch(b) : patch) } : b,
    );
  }, []);

  const go = useCallback((step: Step) => {
    setBill((b) => (b ? { ...b, step } : b));
    window.scrollTo({ top: 0 });
  }, []);

  const saveToHistory = useCallback(() => {
    if (!bill) return;
    setHistory((h) => [bill, ...h.filter((x) => x.id !== bill.id)].slice(0, 30));
    setFriends((f) =>
      [...bill.people.map((p) => p.name), ...f]
        .filter(
          (n, i, all) =>
            all.findIndex((m) => m.toLowerCase() === n.toLowerCase()) === i,
        )
        .slice(0, 24),
    );
  }, [bill]);

  const store = useMemo<Store>(
    () => ({
      ready,
      bill,
      history,
      friends,
      token,
      setToken: (t) => {
        setTokenState(t);
        write(K.token, t || null);
      },
      startBill: (b) => setBill(b ?? newBill()),
      update,
      go,
      closeBill: () => setBill(null),
      saveToHistory,
      openFromHistory: (id) => {
        const b = history.find((x) => x.id === id);
        if (b) setBill({ ...b, step: "result" });
      },
      removeFromHistory: (id) =>
        setHistory((h) => h.filter((x) => x.id !== id)),
      rerollAvatar: (pid) =>
        setBill((b) =>
          b
            ? { ...b, people: b.people.map((p) => (p.id === pid ? { ...p, avatar: randomSeed() } : p)) }
            : b,
        ),
      addPerson: (name) => {
        const n = name.trim().slice(0, 30);
        if (!n) return;
        setBill((b) => {
          if (!b || b.people.some((p) => p.name.toLowerCase() === n.toLowerCase()))
            return b;
          const used = new Set(b.people.map((p) => p.color));
          const color =
            PERSON_COLORS.find((c) => !used.has(c)) ??
            PERSON_COLORS[b.people.length % PERSON_COLORS.length];
          const person: Person = { id: uid(), name: n, color, avatar: randomSeed() };
          return { ...b, people: [...b.people, person] };
        });
      },
    }),
    [ready, bill, history, friends, token, update, go, saveToHistory],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

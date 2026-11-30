"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import Mascot from "../Mascot";
import { Avatar, BottomBar, Button, Icon, TextInput, TopBar } from "../ui";

export default function PeopleScreen() {
  const { bill, update, go, addPerson, rerollAvatar, friends } = useStore();
  const [name, setName] = useState("");
  const [spun, setSpun] = useState<Record<string, number>>({});
  if (!bill) return null;

  const taken = new Set(bill.people.map((p) => p.name.toLowerCase()));
  const suggestions = ["Me", ...friends].filter(
    (n, i, all) => !taken.has(n.toLowerCase()) && all.indexOf(n) === i,
  );

  const add = () => {
    // "Budi, Ani, Citra" adds three at once
    name.split(/[,\n]/).forEach((n) => addPerson(n));
    setName("");
  };
  const remove = (id: string) =>
    update((b) => {
      const assignments = Object.fromEntries(
        Object.entries(b.assignments).map(([item, parts]) => {
          const rest = { ...parts };
          delete rest[id];
          return [item, rest];
        }),
      );
      return { people: b.people.filter((p) => p.id !== id), assignments };
    });
  const reroll = (id: string) => {
    rerollAvatar(id);
    setSpun((s) => ({ ...s, [id]: (s[id] ?? 0) + 1 }));
  };

  return (
    <div>
      <TopBar title="Who's in the squad? 👯" step="people" onBack={() => go("review")} />
      <div className="space-y-5 px-4 pt-2">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name (use commas for a bunch)"
            enterKeyHint="done"
            autoCapitalize="words"
          />
          <Button type="submit" className="w-12 shrink-0 px-0" disabled={!name.trim()} aria-label="Add">
            <Icon name="plus" stroke={2.2} />
          </Button>
        </form>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {suggestions.slice(0, 12).map((n) => (
              <button
                key={n}
                onClick={() => addPerson(n)}
                className="surface h-9 rounded-full px-3.5 text-[13.5px] font-medium shadow-none transition-transform active:scale-95"
              >
                + {n}
              </button>
            ))}
          </div>
        )}

        {bill.people.length === 0 ? (
          <div className="flex flex-col items-center px-6 pt-8 text-center">
            <Mascot size={96} mood="thinking" />
            <p className="mt-4 font-display text-[24px] leading-none">It&apos;s giving… empty</p>
            <p className="mt-2 text-[14px] text-ink-soft">Add everyone who ate, including you.</p>
          </div>
        ) : (
          <>
            <p className="text-center text-[12.5px] text-ink-faint">
              tap an avatar to reroll their look 🎲
            </p>
            <div className="grid grid-cols-3 gap-3">
              {bill.people.map((p, i) => (
                <div
                  key={p.id}
                  className="relative flex animate-jelly flex-col items-center rounded-[22px] px-2 pt-4 pb-3"
                  style={{ animationDelay: `${i * 40}ms`, background: p.color + "2e" }}
                >
                  <button
                    aria-label={`Remove ${p.name}`}
                    onClick={() => remove(p.id)}
                    className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full text-ink/45 active:bg-black/5"
                  >
                    <Icon name="close" size={12} stroke={2.4} />
                  </button>
                  <button
                    key={spun[p.id] ?? 0}
                    onClick={() => reroll(p.id)}
                    className="animate-jelly active:scale-90"
                    aria-label={`Reroll ${p.name}'s avatar`}
                  >
                    <Avatar person={p} size={64} ring="#fff" className="shadow-[0_10px_22px_-12px_rgb(23_20_15/0.45)] rounded-full" />
                  </button>
                  <span className="mt-2.5 w-full truncate text-center text-[14px] font-medium">{p.name}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <BottomBar>
        <Button size="lg" className="w-full" disabled={bill.people.length < 1} onClick={() => go("assign")}>
          {bill.people.length
            ? `Let's go, squad of ${bill.people.length} →`
            : "Add the squad first"}
        </Button>
      </BottomBar>
    </div>
  );
}

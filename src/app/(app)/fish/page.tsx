"use client";

import { useEffect, useMemo, useState } from "react";
import { track } from "@/lib/track";
import { SPECIES, Species } from "@/data/species";
import { useLang } from "@/components/useLang";
import FishPhoto from "@/components/FishPhoto";
import { fishStatus } from "@/lib/reason";

export default function FishPage() {
  const { t, name, sub } = useLang();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Species | null>(null);
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return k
      ? SPECIES.filter((s) =>
          [s.local, s.ar, s.en ?? ""].some((n) => n.toLowerCase().includes(k)),
        )
      : SPECIES;
  }, [q]);

  // searches, logged once the angler stops typing (with no-result searches marked)
  useEffect(() => {
    const k = q.trim();
    if (k.length < 2) return;
    const id = setTimeout(
      () => track("fish_search", { q: k.slice(0, 40), results: list.length }),
      1200,
    );
    return () => clearTimeout(id);
  }, [q, list.length]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t.fish}</h1>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t.searchFish}
        className="h-12 w-full rounded-2xl border-2 border-line bg-white px-4 text-lg"
      />
      <ul className="grid grid-cols-2 gap-3">
        {list.map((s) => {
          const st = fishStatus(s);
          return (
            <li key={s.id}>
              <button
                onClick={() => {
                  track("fish_open", { id: s.id });
                  setOpen(s);
                }}
                className="block w-full text-start"
              >
                <FishPhoto
                  id={s.id}
                  alt={name(s)}
                  className="aspect-[4/3] w-full rounded-2xl"
                />
                <div className="pt-2">
                  <p className="font-bold leading-tight">{name(s)}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {st === "protected" ? (
                      <span className="font-medium text-protected">
                        {t.protectedLabel}
                      </span>
                    ) : s.minCm !== null ? (
                      `${s.minCm} ${t.cm}`
                    ) : (
                      "—"
                    )}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {open && <FishSheet s={open} onClose={() => setOpen(null)} />}
    </div>
  );

  function FishSheet({ s, onClose }: { s: Species; onClose: () => void }) {
    const st = fishStatus(s);
    return (
      <div
        className="fixed inset-0 z-30 flex items-end bg-ink/50"
        onClick={onClose}
      >
        <div
          className="mx-auto w-full max-w-md overflow-hidden rounded-t-3xl bg-white pb-8"
          onClick={(e) => e.stopPropagation()}
        >
          <FishPhoto
            id={s.id}
            alt={name(s)}
            className="aspect-[16/10] w-full"
          />
          <div className="space-y-4 p-5">
            <div>
              <h2 className="text-2xl font-bold">{name(s)}</h2>
              {sub(s) && <p className="text-ink-soft">{sub(s)}</p>}
            </div>
            {st === "protected" ? (
              <p className="rounded-2xl bg-protected p-4 text-lg font-bold text-white">
                {t.protectedLabel}
              </p>
            ) : (
              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-sm text-ink-soft">{t.minSize}</dt>
                  <dd className="text-2xl font-bold">
                    {s.minCm !== null ? `${s.minCm} ${t.cm}` : t.noLimit}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-soft">{t.perDay}</dt>
                  <dd className="text-2xl font-bold">
                    {s.perPerson ?? t.noLimit}
                  </dd>
                </div>
              </dl>
            )}
            {st === "until2026" && (
              <p className="font-medium text-limit">{t.bannedFrom2027}</p>
            )}
            <button
              onClick={onClose}
              className="h-12 w-full rounded-2xl border-2 border-line font-medium"
            >
              {t.done}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

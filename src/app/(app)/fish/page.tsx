"use client";

import { useEffect, useMemo, useState } from "react";
import { track } from "@/lib/track";
import { SPECIES, Species } from "@/data/species";
import { useLang } from "@/components/useLang";
import FishPhoto from "@/components/FishPhoto";
import { fishStatus } from "@/lib/reason";
import { Row, Screen, SearchField, Section, Sheet } from "@/components/ios";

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
    <Screen title={t.fish}>
      <div className="mb-1 mt-1">
        <SearchField value={q} onChange={setQ} placeholder={t.searchFish} />
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5">
        {list.map((s) => {
          const st = fishStatus(s);
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  track("fish_open", { id: s.id });
                  setOpen(s);
                }}
                className="block w-full text-start active:opacity-70"
              >
                <FishPhoto id={s.id} alt={name(s)} className="aspect-[4/3] w-full rounded-[16px]" />
                <p className="mt-2 text-subhead font-semibold leading-tight">{name(s)}</p>
                <p className="mt-0.5 text-footnote text-label2">
                  {st === "protected" ? (
                    <span className="font-semibold text-protected">{t.protectedLabel}</span>
                  ) : s.minCm !== null ? (
                    `${s.minCm} ${t.cm}`
                  ) : (
                    "—"
                  )}
                </p>
              </button>
            </li>
          );
        })}
      </ul>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? name(open) : ""} done={t.done} grouped>
        {open && <FishDetail s={open} />}
      </Sheet>
    </Screen>
  );

  function FishDetail({ s }: { s: Species }) {
    const st = fishStatus(s);
    return (
      <>
        <FishPhoto id={s.id} alt={name(s)} className="aspect-[16/10] w-full rounded-[22px]" />
        <div className="px-1 pt-4">
          <h2 className="text-title2 font-bold">{name(s)}</h2>
          {sub(s) && <p className="text-subhead text-label2">{sub(s)}</p>}
        </div>
        {st === "protected" ? (
          <Section>
            <Row>
              <span className="font-semibold text-protected">{t.protectedLabel}</span>
            </Row>
          </Section>
        ) : (
          <Section footer={st === "until2026" ? <span className="text-limit">{t.bannedFrom2027}</span> : undefined}>
            <Row detail={s.minCm !== null ? `${s.minCm} ${t.cm}` : t.noLimit}>{t.minSize}</Row>
            <Row detail={s.perPerson ?? t.noLimit}>{t.perDay}</Row>
          </Section>
        )}
      </>
    );
  }
}

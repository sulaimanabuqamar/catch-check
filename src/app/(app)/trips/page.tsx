"use client";

import { useState } from "react";
import { findSpecies } from "@/data/species";
import { getTrips } from "@/lib/store";
import { reportError, track } from "@/lib/track";
import { formatDate } from "@/lib/i18n";
import { todayUAE } from "@/lib/verdict";
import { useLang } from "@/components/useLang";
import FishPhoto from "@/components/FishPhoto";

export default function TripsPage() {
  const { t, lang, name } = useLang();
  const trips = getTrips();
  const [copied, setCopied] = useState<string | null>(null);
  const today = todayUAE();

  function report(date: string, counts: Record<string, number>) {
    const rows = Object.entries(counts).map(([id, n]) => {
      const s = findSpecies(id);
      return s
        ? `${lang === "ar" ? s.ar : `${s.local}${s.en ? ` (${s.en})` : ""}`}: ${n}`
        : "";
    });
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return [
      `${t.reportTitle} — ${date}`,
      "",
      ...rows,
      "",
      `${t.reportTotal}: ${total}`,
    ].join("\n");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t.tripsTitle}</h1>
      {trips.length === 0 && (
        <p className="text-lg text-ink-soft">{t.noTrips}</p>
      )}
      {trips.map(({ date, counts }) => {
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        const isToday = date === today;
        return (
          <section key={date} className="border-t-2 border-line pt-4">
            <header className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold">
                {isToday ? t.today : formatDate(date, lang)}
              </h2>
              <span className="text-ink-soft">{t.fishKept(total)}</span>
            </header>
            <ul className="divide-y divide-line">
              {Object.entries(counts).map(([id, n]) => {
                const s = findSpecies(id);
                if (!s) return null;
                const limit = s.perPerson;
                const full = limit !== null && n >= limit;
                return (
                  <li key={id} className="flex items-center gap-3 py-3">
                    <FishPhoto
                      id={s.id}
                      alt={name(s)}
                      className="h-12 w-16 rounded-lg"
                    />
                    <span className="flex-1 font-medium">{name(s)}</span>
                    <span
                      className={`text-lg font-bold ${full && isToday ? "text-limit" : ""}`}
                    >
                      {n}
                      {limit !== null && (
                        <span className="font-normal text-ink-soft">
                          {" "}
                          {t.of} {limit}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="pb-2 pt-2">
              <button
                onClick={() =>
                  navigator.clipboard
                    ?.writeText(report(date, counts))
                    .then(() => {
                      setCopied(date);
                      track("report_copy", {
                        date,
                        species: Object.keys(counts).length,
                      });
                    })
                    .catch((e) =>
                      reportError("page", e, { action: "copy report" }),
                    )
                }
                className="h-12 w-full rounded-2xl border-2 border-line bg-white font-medium"
              >
                {copied === date ? t.copied : t.copyReport}
              </button>
              {copied === date && (
                <p className="mt-2 text-sm text-ink-soft">{t.reportNote}</p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

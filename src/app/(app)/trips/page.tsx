"use client";

import { useState } from "react";
import { findSpecies } from "@/data/species";
import { getTrips } from "@/lib/store";
import { reportError, track } from "@/lib/track";
import { formatDate } from "@/lib/i18n";
import { todayUAE } from "@/lib/verdict";
import { useLang } from "@/components/useLang";
import FishPhoto from "@/components/FishPhoto";
import { Row, Screen, Section } from "@/components/ios";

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
    <Screen title={t.tripsTitle}>
      {trips.length === 0 && <p className="mt-2 text-body text-label2">{t.noTrips}</p>}
      {trips.map(({ date, counts }) => {
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        const isToday = date === today;
        return (
          <Section
            key={date}
            header={
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-subhead font-semibold text-label">{isToday ? t.today : formatDate(date, lang)}</span>
                <span>{t.fishKept(total)}</span>
              </span>
            }
            footer={copied === date ? t.reportNote : undefined}
          >
            {Object.entries(counts).map(([id, n]) => {
              const s = findSpecies(id);
              if (!s) return null;
              const limit = s.perPerson;
              const full = limit !== null && n >= limit;
              return (
                <Row
                  key={id}
                  inset={84}
                  leading={<FishPhoto id={s.id} alt="" thumb className="h-[42px] w-[56px] rounded-[10px]" />}
                  detail={
                    <span className={full && isToday ? "font-semibold text-limit" : "text-label"}>
                      {n}
                      {limit !== null && <span className="text-label2"> {t.of} {limit}</span>}
                    </span>
                  }
                >
                  {name(s)}
                </Row>
              );
            })}
            <Row
              tone="accent"
              onClick={() =>
                navigator.clipboard
                  ?.writeText(report(date, counts))
                  .then(() => {
                    setCopied(date);
                    track("report_copy", { date, species: Object.keys(counts).length });
                  })
                  .catch((e) => reportError("page", e, { action: "copy report" }))
              }
            >
              {copied === date ? t.copied : t.copyReport}
            </Row>
          </Section>
        );
      })}
    </Screen>
  );
}

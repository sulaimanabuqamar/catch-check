"use client";

import { findSpecies } from "@/data/species";
import { getChecks, getTrips, isDemo } from "@/lib/store";
import { todayUAE } from "@/lib/verdict";
import { VERDICT_BG } from "@/lib/reason";
import { useLang } from "@/components/useLang";
import CameraInput from "@/components/CameraInput";
import FishPhoto from "@/components/FishPhoto";
import { CameraIcon } from "@/components/icons";

export default function Home() {
  const { t, name } = useLang();
  const today = getTrips().find((tr) => tr.date === todayUAE());
  const checks = getChecks().slice(0, 6);
  const total = today ? Object.values(today.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="space-y-7">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t.appName}</h1>
        {isDemo() && <span className="rounded-full bg-sand px-3 py-1 text-sm">{t.demoMode}</span>}
      </header>

      <section className="rounded-3xl bg-ink p-5 text-white">
        <p className="text-sand">{t.today}</p>
        <p className="mt-1 text-5xl font-bold">{total}</p>
        <p className="text-white/70">{t.kept}</p>
        {today && (
          <ul className="mt-4 space-y-2">
            {Object.entries(today.counts).map(([id, n]) => {
              const s = findSpecies(id);
              if (!s) return null;
              const full = s.perPerson !== null && n >= s.perPerson;
              return (
                <li key={id} className="flex items-center justify-between text-lg">
                  <span>{name(s)}</span>
                  <span className={full ? "font-bold text-sand" : ""}>
                    {n}
                    {s.perPerson !== null && <span className="text-white/60"> {t.of} {s.perPerson}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <CameraInput ariaLabel={t.checkAFish} className="flex h-16 items-center justify-center gap-3 rounded-2xl bg-sea text-lg font-medium text-white">
        <CameraIcon />
        {t.checkAFish}
      </CameraInput>

      <section>
        <h2 className="mb-3 text-lg font-bold">{t.recent}</h2>
        {checks.length === 0 ? (
          <p className="text-ink-soft">{t.noChecks}</p>
        ) : (
          <ul className="space-y-2">
            {checks.map((c) => {
              const s = findSpecies(c.speciesId);
              if (!s) return null;
              return (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-white p-2">
                  <FishPhoto id={s.id} alt={name(s)} className="h-14 w-20 rounded-xl" />
                  <div className="flex-1">
                    <p className="font-medium">{name(s)}</p>
                    {c.lengthCm !== null && (
                      <p className="text-sm text-ink-soft">
                        {c.lengthCm} {t.cm}
                      </p>
                    )}
                  </div>
                  <span className={`rounded-full px-3 py-1 text-sm font-medium text-white ${VERDICT_BG[c.verdict]}`}>
                    {t[c.verdict]}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

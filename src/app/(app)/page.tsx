"use client";

import { findSpecies } from "@/data/species";
import { getChecks, getTrips, isDemo } from "@/lib/store";
import { todayUAE } from "@/lib/verdict";
import { VERDICT_TEXT } from "@/lib/reason";
import { useLang } from "@/components/useLang";
import CameraInput from "@/components/CameraInput";
import FishPhoto from "@/components/FishPhoto";
import { CameraIcon } from "@/components/icons";
import Link from "next/link";
import { usePlan } from "@/components/usePlan";

export default function Home() {
  const { t, name } = useLang();
  const { plan } = usePlan();
  const today = getTrips().find((tr) => tr.date === todayUAE());
  const checks = getChecks().slice(0, 6);
  const total = today
    ? Object.values(today.counts).reduce((a, b) => a + b, 0)
    : 0;

  return (
    <div className="space-y-7">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t.appName}</h1>
        {isDemo() && (
          <span className="text-sm text-ink-soft">{t.demoMode}</span>
        )}
      </header>

      <section className="rounded-3xl bg-ink p-5 text-white">
        <p className="flex items-baseline gap-3">
          <span className="text-6xl font-bold">{total}</span>
          <span className="text-xl text-white/80">{t.keptToday}</span>
        </p>
        {today && (
          <ul className="mt-4 space-y-2">
            {Object.entries(today.counts).map(([id, n]) => {
              const s = findSpecies(id);
              if (!s) return null;
              const full = s.perPerson !== null && n >= s.perPerson;
              return (
                <li
                  key={id}
                  className="flex items-center justify-between text-lg"
                >
                  <span>{name(s)}</span>
                  <span className={full ? "font-bold text-sand" : ""}>
                    {n}
                    {s.perPerson !== null && (
                      <span className="text-white/60">
                        {" "}
                        {t.of} {s.perPerson}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <CameraInput
        ariaLabel={t.checkAFish}
        className="flex h-16 items-center justify-center gap-3 rounded-2xl bg-sea text-lg font-medium text-white"
      >
        <CameraIcon />
        {t.checkAFish}
      </CameraInput>
      <CameraInput
        library
        ariaLabel={t.choosePhoto}
        className="-mt-4 block text-center font-medium text-sea underline"
      >
        {t.orChoosePhoto}
      </CameraInput>

      <Link
        href="/batch"
        className="-mt-3 flex h-14 items-center justify-center rounded-2xl border-2 border-sea bg-white text-lg font-bold text-sea"
      >
        {t.batchTitle}
      </Link>

      {plan && (
        <p className="-mt-3 flex items-baseline justify-between gap-3">
          <span className="font-medium">
            {t.plansLeft(plan.left, plan.allowance)}
            <span className="block text-sm font-normal text-ink-soft">{t.plansUses2}</span>
          </span>
          <Link href="/plans" className="font-medium text-sea underline">
            {t.plansSeePlans}
          </Link>
        </p>
      )}

      <Link href="/map" className="-mt-3 block font-medium text-sea underline">
        {t.mapOpen}
      </Link>

      <section>
        <h2 className="mb-3 text-lg font-bold">{t.recent}</h2>
        {checks.length === 0 ? (
          <p className="text-ink-soft">{t.noChecks}</p>
        ) : (
          <ul className="divide-y divide-line">
            {checks.map((c) => {
              const s = findSpecies(c.speciesId);
              if (!s) return null;
              return (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <FishPhoto
                    id={s.id}
                    alt={name(s)}
                    className="h-14 w-20 rounded-xl"
                  />
                  <div className="flex-1">
                    <p className="font-medium">{name(s)}</p>
                    {c.lengthCm !== null && (
                      <p className="text-sm text-ink-soft">
                        {c.lengthCm} {t.cm}
                      </p>
                    )}
                  </div>
                  <span className={`font-bold ${VERDICT_TEXT[c.verdict]}`}>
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

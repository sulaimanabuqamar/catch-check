"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/track";
import { findSpecies } from "@/data/species";
import { askTypeNext, getChecks, getTrips, isDemo } from "@/lib/store";
import { todayUAE } from "@/lib/verdict";
import { VERDICT_TEXT } from "@/lib/reason";
import { tier } from "@/lib/plans";
import { useLang } from "@/components/useLang";
import PhotoButton from "@/components/PhotoButton";
import FishPhoto from "@/components/FishPhoto";
import { ScanFishIcon } from "@/components/icons";
import { usePlan } from "@/components/usePlan";
import { primaryClass, Row, Screen, Section, TextButton, thumbClass } from "@/components/ios";
import PlanSheet from "@/components/PlanSheet";
import PendingList from "@/components/PendingList";

/** Recent checks shown before "Show more". */
const FEW = 2;

export default function Home() {
  const { t, name } = useLang();
  const { plan } = usePlan();
  const router = useRouter();
  const [tierSheet, setTierSheet] = useState(false);
  const [more, setMore] = useState(false);
  const today = getTrips().find((tr) => tr.date === todayUAE());
  const recent = getChecks()
    .slice(0, 6)
    .filter((c) => findSpecies(c.speciesId));
  const checks = more ? recent : recent.slice(0, FEW);
  const kept = Object.entries(today?.counts ?? {});
  const total = kept.reduce((a, [, n]) => a + n, 0);
  const batchLocked = plan !== null && !tier(plan.tier).batch;

  return (
    <Screen title={t.appName}>
      {isDemo() && <p className="-mt-3 pb-3 text-footnote text-label2">{t.demoMode}</p>}

      {/* what was kept today, each fish against its daily limit */}
      <section className="rounded-[22px] bg-ink px-[20px] pb-[12px] pt-[17px] text-white">
        <p className="flex items-baseline gap-[12px] pb-[8px]">
          <span className="text-[57px] font-bold leading-[56px] tabular-nums">{total}</span>
          <span className="text-[20px] leading-7 text-foam2">{t.keptToday}</span>
        </p>
        {kept.map(([id, n]) => {
          const s = findSpecies(id);
          if (!s) return null;
          const full = s.perPerson !== null && n >= s.perPerson;
          return (
            <p key={id} className="flex min-h-[36px] items-center justify-between gap-4 text-body">
              <span className="min-w-0 text-foam">{name(s)}</span>
              <span className={`shrink-0 font-semibold ${full ? "text-sun" : ""}`}>
                {n}
                {s.perPerson !== null && ` ${t.of} ${s.perPerson}`}
              </span>
            </p>
          );
        })}
      </section>

      <PhotoButton label={t.checkAFish} className={`${primaryClass} mt-[16px]`}>
        <ScanFishIcon size={30} />
        {t.checkAFish}
      </PhotoButton>
      <TextButton
        className="mt-px w-full"
        onClick={() => {
          track("type_length_start", { from: "home" });
          askTypeNext();
          router.push("/check");
        }}
      >
        {t.typeLength}
      </TextButton>

      <PendingList />

      {checks.length > 0 && (
        <Section
          className="!mt-[15px]"
          header={
            <span className="flex items-center justify-between gap-3">
              {t.recent}
              {recent.length > checks.length && (
                <button type="button" onClick={() => setMore(true)} className="-my-3 py-3 text-body font-normal text-accent active:opacity-50">
                  {t.showMore}
                </button>
              )}
            </span>
          }
        >
          {checks.map((c) => {
            const s = findSpecies(c.speciesId)!;
            return (
              <Row
                key={c.id}
                leading={<FishPhoto id={s.id} alt="" thumb className={thumbClass} />}
                sub={c.lengthCm !== null ? `${c.lengthCm} ${t.cm}` : undefined}
                detail={<span className={`font-semibold ${VERDICT_TEXT[c.verdict]}`}>{t[c.verdict]}</span>}
              >
                <span className="font-semibold">{name(s)}</span>
              </Row>
            );
          })}
        </Section>
      )}

      <Section footer={plan ? t.plansLeft(plan.left, plan.allowance) : undefined}>
        {batchLocked ? (
          <Row onClick={() => setTierSheet(true)} chevron>
            {t.batchTitle}
          </Row>
        ) : (
          <Row href="/batch" chevron>
            {t.batchTitle}
          </Row>
        )}
        <Row href="/map" chevron>
          {t.mapTitle}
        </Row>
      </Section>

      <PlanSheet open={tierSheet} kind="tier" plan={plan} onClose={() => setTierSheet(false)} />
    </Screen>
  );
}

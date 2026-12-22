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
import CameraInput from "@/components/CameraInput";
import FishPhoto from "@/components/FishPhoto";
import { CameraIcon } from "@/components/icons";
import { usePlan } from "@/components/usePlan";
import {
  primaryClass,
  Row,
  Screen,
  Section,
  TextButton,
  textButtonClass,
} from "@/components/ios";
import PlanSheet from "@/components/PlanSheet";
import PendingList from "@/components/PendingList";

export default function Home() {
  const { t, name } = useLang();
  const { plan } = usePlan();
  const router = useRouter();
  const [tierSheet, setTierSheet] = useState(false);
  const today = getTrips().find((tr) => tr.date === todayUAE());
  const checks = getChecks().slice(0, 6);
  const total = today
    ? Object.values(today.counts).reduce((a, b) => a + b, 0)
    : 0;
  const batchLocked = plan !== null && !tier(plan.tier).batch;

  return (
    <Screen title={t.appName}>
      {isDemo() && <p className="text-footnote text-label2">{t.demoMode}</p>}

      <p className="mt-3 flex items-baseline gap-2.5">
        <span className="text-[64px] font-bold leading-none tracking-tight tabular-nums">
          {total}
        </span>
        <span className="text-title3 text-label2">{t.keptToday}</span>
      </p>

      {today && Object.keys(today.counts).length > 0 && (
        <Section>
          {Object.entries(today.counts).map(([id, n]) => {
            const s = findSpecies(id);
            if (!s) return null;
            const full = s.perPerson !== null && n >= s.perPerson;
            return (
              <Row
                key={id}
                detail={
                  <span className={full ? "font-semibold text-limit" : ""}>
                    {n}
                    {s.perPerson !== null && ` ${t.of} ${s.perPerson}`}
                  </span>
                }
              >
                {name(s)}
              </Row>
            );
          })}
        </Section>
      )}

      <div className="mt-7">
        <CameraInput ariaLabel={t.checkAFish} className={primaryClass}>
          <CameraIcon size={22} />
          {t.checkAFish}
        </CameraInput>
        <CameraInput
          library
          ariaLabel={t.choosePhoto}
          className={`${textButtonClass} mt-1 w-full`}
        >
          {t.choosePhoto}
        </CameraInput>
        <TextButton
          className="w-full"
          onClick={() => {
            track("type_length_start", { from: "home" });
            askTypeNext();
            router.push("/check");
          }}
        >
          {t.typeLength}
        </TextButton>
      </div>

      <Section
        footer={plan ? t.plansLeft(plan.left, plan.allowance) : undefined}
      >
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

      <PendingList />

      {checks.length > 0 && (
        <Section header={t.recent}>
          {checks.map((c) => {
            const s = findSpecies(c.speciesId);
            if (!s) return null;
            return (
              <Row
                key={c.id}
                inset={84}
                leading={
                  <FishPhoto
                    id={s.id}
                    alt=""
                    className="h-[42px] w-[56px] rounded-[10px]"
                  />
                }
                sub={c.lengthCm !== null ? `${c.lengthCm} ${t.cm}` : undefined}
                detail={
                  <span
                    className={`text-subhead font-semibold ${VERDICT_TEXT[c.verdict]}`}
                  >
                    {t[c.verdict]}
                  </span>
                }
              >
                {name(s)}
              </Row>
            );
          })}
        </Section>
      )}

      <PlanSheet
        open={tierSheet}
        kind="tier"
        plan={plan}
        onClose={() => setTierSheet(false)}
      />
    </Screen>
  );
}

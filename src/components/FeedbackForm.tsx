"use client";

import { useState } from "react";
import { flush, track } from "@/lib/track";
import { useLang } from "./useLang";
import { PrimaryButton, Row, Screen, Section, Segmented, TextButton } from "./ios";

export const WHO = [
  "fish_uae",
  "fish_sometimes",
  "knows_angler",
  "other",
] as const;
export type Who = (typeof WHO)[number];

/** After the first check: who the tester is, Al Dhafra or not, rating 1–5, two questions. Sent as one "feedback" event. */
export default function FeedbackForm({
  source,
  onDone,
  skippable,
}: {
  source: "first_verdict" | "report_problem";
  onDone: () => void;
  skippable?: boolean;
}) {
  const { t } = useLang();
  const [rating, setRating] = useState<number | null>(null);
  const [wrong, setWrong] = useState("");
  const [add, setAdd] = useState("");
  const [who, setWho] = useState<Who | null>(null);
  const [dhafra, setDhafra] = useState<boolean | null>(null);
  const [sent, setSent] = useState(false);
  const report = source === "report_problem";
  const can =
    rating !== null ||
    wrong.trim() !== "" ||
    add.trim() !== "" ||
    who !== null ||
    dhafra !== null;
  const whoLabel: Record<Who, string> = {
    fish_uae: t.whoFishUae,
    fish_sometimes: t.whoFishSometimes,
    knows_angler: t.whoKnowsAngler,
    other: t.whoOther,
  };

  function send() {
    track("feedback", {
      source,
      who: report ? undefined : who,
      fromDhafra: report ? undefined : dhafra,
      rating,
      wrong: wrong.trim().slice(0, 1000) || null,
      add: add.trim().slice(0, 1000) || null,
    });
    flush();
    setSent(true);
    setTimeout(onDone, 900);
  }

  if (sent)
    return (
      <Screen title={report ? t.reportProblem : t.howWasIt} large={false}>
        <p className="py-16 text-center text-title2 font-bold">{t.thanks}</p>
      </Screen>
    );
  const area = "block min-h-24 w-full resize-none bg-transparent px-4 py-[11px] text-body outline-none placeholder:text-label3";
  return (
    <Screen
      title={report ? t.reportProblem : t.howWasIt}
      large={!report}
      back={report ? { href: "/settings", label: t.settings } : undefined}
      trailing={
        skippable ? (
          <TextButton
            onClick={() => {
              track("feedback_skipped", { source });
              onDone();
            }}
          >
            {t.skip}
          </TextButton>
        ) : undefined
      }
    >
      {!report && (
        <>
          <Section header={t.whoAreYou}>
            {WHO.map((w) => (
              <Row key={w} onClick={() => setWho(w)} checked={who === w}>
                {whoLabel[w]}
              </Row>
            ))}
          </Section>
          <Section header={t.fromDhafra} plain>
            <Segmented
              label={t.fromDhafra}
              value={dhafra}
              onChange={setDhafra}
              options={[
                { value: true, label: t.yes },
                { value: false, label: t.no },
              ]}
            />
          </Section>
        </>
      )}
      <Section
        header={t.rateIt}
        plain
        footer={
          <span className="flex justify-between" dir="ltr">
            <span>{t.rateLow}</span>
            <span>{t.rateHigh}</span>
          </span>
        }
      >
        <div dir="ltr">
          <Segmented label={t.rateIt} value={rating} onChange={setRating} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))} />
        </div>
      </Section>
      <Section header={t.whatWrong}>
        <textarea value={wrong} onChange={(e) => setWrong(e.target.value)} maxLength={1000} aria-label={t.whatWrong} className={area} />
      </Section>
      <Section header={t.whatAdd}>
        <textarea value={add} onChange={(e) => setAdd(e.target.value)} maxLength={1000} aria-label={t.whatAdd} className={area} />
      </Section>
      <div className="mt-8">
        <PrimaryButton onClick={send} disabled={!can}>
          {t.send}
        </PrimaryButton>
      </div>
    </Screen>
  );
}

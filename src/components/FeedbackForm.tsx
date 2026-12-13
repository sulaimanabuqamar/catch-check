"use client";

import { useState } from "react";
import { flush, track } from "@/lib/track";
import { useLang } from "./useLang";

/** Rating 1–5 plus two questions. Sent as one "feedback" event. */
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
  const [sent, setSent] = useState(false);
  const report = source === "report_problem";
  const can = rating !== null || wrong.trim() !== "" || add.trim() !== "";

  function send() {
    track("feedback", {
      source,
      rating,
      wrong: wrong.trim().slice(0, 1000) || null,
      add: add.trim().slice(0, 1000) || null,
    });
    flush();
    setSent(true);
    setTimeout(onDone, 900);
  }

  if (sent)
    return <p className="py-10 text-center text-xl font-bold">{t.thanks}</p>;

  const area =
    "mt-1 min-h-24 w-full rounded-2xl border-2 border-line bg-white p-3 text-lg outline-none focus:border-sea";
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">
        {report ? t.reportProblem : t.howWasIt}
      </h1>
      <div>
        <p className="font-medium">{t.rateIt}</p>
        <div className="mt-2 grid grid-cols-5 gap-2" dir="ltr">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => setRating(n)}
              aria-pressed={rating === n}
              className={`h-14 rounded-2xl text-xl font-bold ${rating === n ? "bg-ink text-white" : "border-2 border-line bg-white"}`}
            >
              {n}
            </button>
          ))}
        </div>
        <div
          className="mt-1 flex justify-between text-sm text-ink-soft"
          dir="ltr"
        >
          <span>{t.rateLow}</span>
          <span>{t.rateHigh}</span>
        </div>
      </div>
      <label className="block">
        <span className="font-medium">{t.whatWrong}</span>
        <textarea
          value={wrong}
          onChange={(e) => setWrong(e.target.value)}
          maxLength={1000}
          className={area}
        />
      </label>
      <label className="block">
        <span className="font-medium">{t.whatAdd}</span>
        <textarea
          value={add}
          onChange={(e) => setAdd(e.target.value)}
          maxLength={1000}
          className={area}
        />
      </label>
      <button
        onClick={send}
        disabled={!can}
        className="h-14 w-full rounded-2xl bg-sea text-lg font-bold text-white disabled:opacity-40"
      >
        {t.send}
      </button>
      {skippable && (
        <button
          onClick={() => {
            track("feedback_skipped", { source });
            onDone();
          }}
          className="h-12 w-full font-medium text-ink-soft underline"
        >
          {t.skip}
        </button>
      )}
    </div>
  );
}

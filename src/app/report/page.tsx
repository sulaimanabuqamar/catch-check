"use client";

import { useEffect, useState } from "react";
import { findSpecies } from "@/data/species";
import { getTrip, Trip } from "@/lib/store";
import SourceLine from "@/components/SourceLine";

export default function ReportPage() {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => setTrip(getTrip()), []);
  if (!trip) return null;

  const lines = Object.entries(trip.kept).map(([id, n]) => {
    const s = findSpecies(id);
    return s ? `- ${s.local}${s.en ? ` (${s.en})` : ""} / ${s.ar}: ${n}` : null;
  }).filter(Boolean);
  const total = Object.values(trip.kept).reduce((a, b) => a + b, 0);

  const text = [
    `Recreational fishing trip — ${trip.date}`,
    `رحلة صيد ترفيهي — ${trip.date}`,
    "",
    "Species and quantities kept / الأنواع والكميات:",
    ...(lines.length ? lines : ["- none kept / لا شيء"]),
    "",
    `Total fish kept: ${total}`,
  ].join("\n");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Catch report — draft</h2>
        <p lang="ar" dir="rtl" className="text-neutral-600">مسودة تقرير الصيد</p>
      </div>
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        This is a draft summary to help you report. It is <b>not</b> EAD&apos;s official form. EAD Decision No. 4 of 2023 asks
        recreational anglers to report the species and quantities caught after each trip, by the means EAD specifies.
      </p>
      <SourceLine id="ead-decision-4-2023" />
      <pre className="whitespace-pre-wrap rounded-lg border bg-neutral-50 p-3 text-sm">{text}</pre>
      <button
        className="w-full rounded-xl bg-sky-800 py-3 font-semibold text-white"
        onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {})}
      >
        {copied ? "Copied" : "Copy report · نسخ"}
      </button>
    </div>
  );
}

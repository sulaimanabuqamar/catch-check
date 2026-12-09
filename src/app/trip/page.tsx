"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { findSpecies } from "@/data/species";
import { getTrip, removeFish, resetTrip, Trip } from "@/lib/store";

export default function TripPage() {
  const [trip, setTrip] = useState<Trip | null>(null);
  useEffect(() => setTrip(getTrip()), []);
  if (!trip) return null;

  const rows = Object.entries(trip.kept);
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Today&apos;s trip</h2>
        <p lang="ar" dir="rtl" className="text-neutral-600">رحلة اليوم · {trip.date}</p>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-neutral-600">
          Nothing kept yet. When a check says KEEP, tap &quot;add to trip log&quot;. <Link href="/" className="underline">Check a fish</Link>
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {rows.map(([id, n]) => {
            const s = findSpecies(id);
            if (!s) return null;
            const limit = s.perPerson;
            const pct = limit ? Math.min(100, (n / limit) * 100) : 0;
            return (
              <li key={id} className="space-y-1 p-3">
                <div className="flex justify-between">
                  <span>{s.local} <span lang="ar" className="text-neutral-500">· {s.ar}</span></span>
                  <span className="font-semibold">{n}{limit ? ` / ${limit}` : ""}</span>
                </div>
                {limit && (
                  <div className="h-2 rounded bg-neutral-200">
                    <div className={`h-2 rounded ${n >= limit ? "bg-orange-600" : "bg-emerald-600"}`} style={{ width: `${pct}%` }} />
                  </div>
                )}
                <div className="flex justify-between text-xs text-neutral-500">
                  <span>{limit ? `Daily limit per person: ${limit} (EAD 2023)` : "No daily limit on EAD's list"}</span>
                  <button className="underline" onClick={() => setTrip(removeFish(id))}>Remove one</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Link href="/report" className="rounded-xl bg-sky-800 py-3 text-center font-semibold text-white">Draft catch report</Link>
        <button
          className="rounded-xl border py-3 font-semibold"
          onClick={() => { if (confirm("Clear today's trip log on this phone?")) setTrip(resetTrip()); }}
        >
          Clear trip
        </button>
      </div>
      <p className="text-xs text-neutral-500">The trip log is saved only on this phone and starts fresh each day.</p>
    </div>
  );
}

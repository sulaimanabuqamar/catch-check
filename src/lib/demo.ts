// Sample data for demo mode. Stored under demo keys and never sent to the counter.
import type { CheckRecord } from "./store";

function shift(today: string, days: number) {
  const d = new Date(today + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

type Row = [daysAgo: number, speciesId: string, lengthCm: number | null, verdict: CheckRecord["verdict"], kept: boolean];

const ROWS: Row[] = [
  [0, "hamour", 52, "KEEP", true],
  [0, "hamour", 38, "RELEASE", false],
  [0, "shaari", 31, "KEEP", true],
  [0, "farsh", 40, "PROTECTED", false],
  [0, "safi", 26, "KEEP", true],
  [0, "safi", 21, "RELEASE", false],
  [0, "hamour", 47, "KEEP", true],
  [0, "hamour", 49, "LIMIT", false],
  [2, "kanaad", 74, "KEEP", true],
  [2, "kanaad", 68, "KEEP", true],
  [2, "zeraidi", 29, "RELEASE", false],
  [2, "faskar", 30, "KEEP", true],
  [5, "shaari", 24, "RELEASE", false],
  [5, "shaari", 33, "KEEP", true],
  [5, "yanam", 28, "KEEP", true],
  [5, "sekal", 55, "RELEASE", false],
  [9, "hamour", 46, "KEEP", true],
  [9, "gabit", 27, "KEEP", true],
  [9, "safi", 25, "KEEP", true],
];

export function demoChecks(today: string): CheckRecord[] {
  return ROWS.map(([ago, speciesId, lengthCm, verdict, kept], i) => ({
    id: `demo-${i}`,
    date: shift(today, ago),
    speciesId,
    lengthCm,
    verdict,
    kept,
  }));
}

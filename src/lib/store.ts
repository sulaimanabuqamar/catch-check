// All app data lives in localStorage on this phone. No name, number, location or photo.
// Demo mode uses its own keys, so sample data never mixes with real data and is never sent.
import { useSyncExternalStore } from "react";
import type { Lang } from "./i18n";
import { todayUAE, type VerdictType } from "./verdict";
import { demoChecks } from "./demo";

export type CheckRecord = {
  id: string;
  date: string; // YYYY-MM-DD, UAE
  speciesId: string;
  lengthCm: number | null;
  verdict: VerdictType;
  kept: boolean;
};

const EVT = "cc-change";
let version = 0;

function ls(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
function read<T>(key: string, fallback: T): T {
  try {
    const v = ls()?.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === undefined) ls()?.removeItem(key);
    else ls()?.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
  version++;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVT));
}

/** Re-renders on any data change. Returns false until running in the browser. */
export function useStore(): boolean {
  const v = useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => version,
    () => -1,
  );
  return v !== -1;
}

// --- preferences
export const getLang = () => read<Lang | null>("cc.lang", null);
export const setLang = (l: Lang) => write("cc.lang", l);
export const getConsent = () => read<boolean | null>("cc.consent", null);
export const setConsent = (v: boolean) => write("cc.consent", v);
export const isDemo = () => read<boolean>("cc.demo", false);
export function setDemo(on: boolean) {
  write("cc.demo", on);
  write("cc.demo.checks", on ? demoChecks(todayUAE()) : undefined);
}

// --- checks and kept fish
const checksKey = () => (isDemo() ? "cc.demo.checks" : "cc.checks");
export const getChecks = (): CheckRecord[] => read<CheckRecord[]>(checksKey(), []);

/** Saves a check. Real data is saved only with consent; demo data always (it's local and fake). */
export function saveCheck(c: Omit<CheckRecord, "id" | "date" | "kept">): CheckRecord {
  const rec: CheckRecord = { ...c, id: Math.random().toString(36).slice(2), date: todayUAE(), kept: false };
  if (isDemo() || getConsent() === true) write(checksKey(), [rec, ...getChecks()]);
  return rec;
}
export function markKept(id: string, kept: boolean) {
  write(checksKey(), getChecks().map((c) => (c.id === id ? { ...c, kept } : c)));
}
export function keptToday(speciesId: string): number {
  const today = todayUAE();
  return getChecks().filter((c) => c.kept && c.date === today && c.speciesId === speciesId).length;
}
export function clearData() {
  write("cc.checks", undefined);
  write("cc.demo.checks", undefined);
  write("cc.demo", false);
}

/** Kept fish grouped by day, newest first: [{date, counts: {speciesId: n}}] */
export function getTrips(): { date: string; counts: Record<string, number> }[] {
  const byDay = new Map<string, Record<string, number>>();
  for (const c of getChecks()) {
    if (!c.kept) continue;
    const day = byDay.get(c.date) ?? {};
    day[c.speciesId] = (day[c.speciesId] ?? 0) + 1;
    byDay.set(c.date, day);
  }
  return [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([date, counts]) => ({ date, counts }));
}

// --- anonymous proof counter (never in demo mode, only with consent)
export function sendEvent(e: { kind: "check" | "answer"; speciesId: string; verdict: string; wouldHaveKept?: boolean }) {
  if (isDemo() || getConsent() !== true) return;
  fetch("/api/event", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(e),
    keepalive: true,
  }).catch(() => {});
}

// --- the photo just taken (kept in memory only)
let photo: string | null = null;
export function setPhoto(file: File | null) {
  if (photo) URL.revokeObjectURL(photo);
  photo = file ? URL.createObjectURL(file) : null;
  version++;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVT));
}
export const getPhoto = () => photo;

// Trips and checks live in localStorage on this phone. Usage events go to /api/track (see track.ts).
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
/** Tells every screen that stored data changed. */
export function notify() {
  version++;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVT));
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

// Appearance (Settings): light unless the person picks something else; "auto" follows the phone. The choice is
// put on <html> as data-theme, which the colours in globals.css read, and in the theme-color tags, which colour
// the bar at the top of the phone. theme-script.ts (in the page head) does the same before the first paint.
export type Theme = "auto" | "light" | "dark";
export const getTheme = () => read<Theme>("cc.theme", "light");
const BAR = { light: "#eef4f3", dark: "#07252b" };
function paintTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  const add = (color: string, media?: string) => {
    const m = document.createElement("meta");
    m.name = "theme-color";
    m.content = color;
    if (media) m.media = media;
    document.head.appendChild(m);
  };
  if (t === "auto") {
    add(BAR.light, "(prefers-color-scheme: light)");
    add(BAR.dark, "(prefers-color-scheme: dark)");
  } else add(t === "dark" ? BAR.dark : BAR.light);
}
export function applyTheme(t: Theme = getTheme()) {
  if (typeof document !== "undefined") paintTheme(t);
}
export function setTheme(t: Theme) {
  write("cc.theme", t);
  applyTheme(t);
}
export const setConsent = (v: boolean) => write("cc.consent", v);
export const isDemo = () => read<boolean>("cc.demo", false);
export function setDemo(on: boolean) {
  write("cc.demo", on);
  write("cc.demo.checks", on ? demoChecks(todayUAE()) : undefined);
}

// --- checks and kept fish
const checksKey = () => (isDemo() ? "cc.demo.checks" : "cc.checks");
export const getChecks = (): CheckRecord[] =>
  read<CheckRecord[]>(checksKey(), []);

/** Saves a check. Real data is saved only with consent; demo data always (it's local and fake). */
export function saveCheck(
  c: Omit<CheckRecord, "id" | "date" | "kept">,
): CheckRecord {
  const rec: CheckRecord = {
    ...c,
    id: Math.random().toString(36).slice(2),
    date: todayUAE(),
    kept: false,
  };
  if (isDemo() || getConsent() === true)
    write(checksKey(), [rec, ...getChecks()]);
  return rec;
}
export function markKept(id: string, kept: boolean) {
  write(
    checksKey(),
    getChecks().map((c) => (c.id === id ? { ...c, kept } : c)),
  );
}
export function keptToday(speciesId: string): number {
  const today = todayUAE();
  return getChecks().filter(
    (c) => c.kept && c.date === today && c.speciesId === speciesId,
  ).length;
}
export const feedbackDone = () => read<boolean>("cc.fb", false);
export const setFeedbackDone = () => write("cc.fb", true);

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
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, counts]) => ({ date, counts }));
}

// --- the photo just taken (kept in memory only)
let photo: string | null = null;
let photoUpload = false; // chosen from the photo library, not taken with the camera
// Home's "Type the length": the check screen opens straight at the typed check (read once)
let typeNext = false;
export const askTypeNext = () => { typeNext = true; };
export function takeTypeNext() { const v = typeNext; typeNext = false; return v; }

export function setPhoto(file: File | null, upload = false) {
  if (photo) URL.revokeObjectURL(photo);
  photo = file ? URL.createObjectURL(file) : null;
  photoUpload = Boolean(file) && upload;
  version++;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVT));
}
export const getPhoto = () => photo;
export const isUpload = () => photoUpload;

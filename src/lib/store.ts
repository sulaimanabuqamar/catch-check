// Everything is kept on this phone (localStorage). Nothing personal is stored:
// no name, no phone number, no location, no photo.

import { todayUAE } from "./verdict";

export type Trip = { date: string; kept: Record<string, number> };
export type Answer = {
  speciesId: string;
  verdict: string;
  wouldHaveKept: boolean;
  date: string;
  synced: boolean;
};

const K = { consent: "cc.consent", trip: "cc.trip", answers: "cc.answers" };

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: app still works, nothing saved */
  }
}

export function getConsent(): boolean | null {
  return read<boolean | null>(K.consent, null);
}
export function setConsent(v: boolean) {
  write(K.consent, v);
}

/** Today's trip. A trip resets automatically on a new UAE calendar day. */
export function getTrip(): Trip {
  const t = read<Trip | null>(K.trip, null);
  const today = todayUAE();
  if (!t || t.date !== today) return { date: today, kept: {} };
  return t;
}
export function keepFish(speciesId: string): Trip {
  const t = getTrip();
  t.kept[speciesId] = (t.kept[speciesId] ?? 0) + 1;
  write(K.trip, t);
  return t;
}
export function removeFish(speciesId: string): Trip {
  const t = getTrip();
  if (t.kept[speciesId]) t.kept[speciesId] -= 1;
  if (t.kept[speciesId] === 0) delete t.kept[speciesId];
  write(K.trip, t);
  return t;
}
export function resetTrip(): Trip {
  const t = { date: todayUAE(), kept: {} };
  write(K.trip, t);
  return t;
}

export function getAnswers(): Answer[] {
  return read<Answer[]>(K.answers, []);
}
export function addAnswer(a: Omit<Answer, "synced" | "date">) {
  const list = getAnswers();
  list.push({ ...a, date: todayUAE(), synced: false });
  write(K.answers, list);
}

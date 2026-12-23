import type { Species } from "@/data/species";

export type VerdictType = "KEEP" | "RELEASE" | "CLOSED" | "PROTECTED" | "LIMIT";

export type RuleLine = { text: string; source: string };

export type Verdict = {
  type: VerdictType;
  headline: string;
  headlineAr: string;
  why: string;
  rules: RuleLine[]; // every rule that decided or informed the verdict
  notes: string[]; // gaps we could not source, shown plainly
};

const LABELS: Record<VerdictType, { en: string; ar: string }> = {
  KEEP: { en: "KEEP", ar: "يمكنك الاحتفاظ بها" },
  RELEASE: { en: "RELEASE — undersize", ar: "أطلقها — أصغر من الحد المسموح" },
  CLOSED: { en: "CLOSED SEASON", ar: "موسم مغلق" },
  PROTECTED: { en: "PROTECTED — release", ar: "محمية — أطلقها" },
  LIMIT: { en: "LIMIT REACHED — release", ar: "بلغت الحد اليومي — أطلقها" },
};

function inRange(date: string, from?: string, to?: string) {
  return (!from || date >= from) && (!to || date <= to);
}

/**
 * "Measure it": the length is only the AI's guess (nothing in the photo to measure against) and it is from
 * the minimum up to less than 1.1 times the minimum, so a small error would turn a keep into a fine.
 */
export function tooClose(s: Species, guessCm: number | null): boolean {
  // compared in whole numbers: 45 * 1.1 is 49.50000000000001 in floating point
  return s.minCm !== null && guessCm !== null && guessCm >= s.minCm && guessCm * 10 < s.minCm * 11;
}

/** Today's date in Abu Dhabi (UTC+4), as YYYY-MM-DD. */
export function todayUAE(now = new Date()): string {
  const t = new Date(now.getTime() + 4 * 3600 * 1000);
  return t.toISOString().slice(0, 10);
}

export function check(
  s: Species,
  lengthCm: number | null,
  keptToday: number,
  date: string = todayUAE(),
): Verdict {
  const rules: RuleLine[] = [];
  const notes: string[] = [];
  const make = (type: VerdictType, why: string): Verdict => ({
    type,
    headline: LABELS[type].en,
    headlineAr: LABELS[type].ar,
    why,
    rules,
    notes,
  });

  // 1. Protected (always, or from a date)
  const prot = s.protected?.find((p) => inRange(date, p.from, p.to));
  if (prot) {
    rules.push({ text: prot.reason, source: prot.source });
    return make("PROTECTED", `${s.local} may not be kept by recreational anglers in Abu Dhabi.`);
  }
  for (const e of s.exceptions ?? []) {
    if (inRange(date, e.from, e.to)) rules.push({ text: e.note, source: e.source });
  }

  // 2. Closed season: no breeding-season rule is in force in our sources
  //    (Ministerial Decision No. 74 of 2026 cancelled it). Kept as a verdict type
  //    so a sourced season can be added to the data without code changes.

  // 3. Minimum length
  if (s.minCm !== null) {
    rules.push({ text: `Minimum legal length: ${s.minCm} cm (total length).`, source: s.lengthSource! });
    if (lengthCm === null) {
      notes.push("Enter the length to check the minimum size.");
    } else if (lengthCm < s.minCm) {
      return make(
        "RELEASE",
        `${lengthCm} cm is below the ${s.minCm} cm minimum. Return it to the sea.`,
      );
    }
  } else {
    notes.push(
      "No minimum length for this species on the Decree 580/2015 chart we checked. Check EAD before keeping a small fish.",
    );
  }

  // 4. Daily limit
  if (s.perPerson !== null) {
    rules.push({
      text: `Daily limit: ${s.perPerson} per person, ${s.perBoat} per boat.`,
      source: s.limitSource!,
    });
    if (keptToday >= s.perPerson) {
      return make(
        "LIMIT",
        `You have already kept ${keptToday} ${s.local} today. The limit is ${s.perPerson} per person.`,
      );
    }
  } else {
    notes.push("No daily limit listed for this species on EAD's list of 24 limited species.");
  }

  const left = s.perPerson !== null ? s.perPerson - keptToday - 1 : null;
  return make(
    "KEEP",
    left !== null
      ? `Legal to keep. After this one you can keep ${left} more ${s.local} today.`
      : "Legal to keep under the rules we could source.",
  );
}

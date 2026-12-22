import type { Dict } from "./i18n";
import type { Species } from "@/data/species";
import type { VerdictType } from "./verdict";

export const VERDICT_TEXT: Record<VerdictType, string> = {
  KEEP: "text-keep",
  RELEASE: "text-release",
  CLOSED: "text-limit",
  PROTECTED: "text-protected",
  LIMIT: "text-limit",
};

export const VERDICT_BG: Record<VerdictType, string> = {
  KEEP: "bg-keep-fill",
  RELEASE: "bg-release-fill",
  CLOSED: "bg-limit-fill",
  PROTECTED: "bg-protected-fill",
  LIMIT: "bg-limit-fill",
};

export function fishStatus(s: Species) {
  if (s.protected?.some((p) => !p.from)) return "protected" as const;
  if (s.protected?.some((p) => p.from)) return "until2026" as const;
  return "open" as const;
}

/** One short reason under the verdict, e.g. "Minimum 45 cm". */
export function shortReason(t: Dict, s: Species, v: VerdictType, keptBefore: number): string {
  if (v === "PROTECTED") return t.reasonProtected;
  if (v === "RELEASE") return t.reasonMin(s.minCm ?? 0);
  if (v === "LIMIT") return t.reasonLimit(s.perPerson ?? 0);
  if (s.openSource) return t.reasonNoRule;
  if (s.perPerson !== null) return t.reasonLeft(Math.max(0, s.perPerson - keptBefore - 1));
  return t.reasonOk;
}

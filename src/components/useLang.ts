"use client";

import { DICT, type Lang } from "@/lib/i18n";
import { getLang, useStore } from "@/lib/store";
import type { Species } from "@/data/species";

export function useLang() {
  const ready = useStore();
  const lang: Lang = (ready && getLang()) || "en";
  const t = DICT[lang];
  const name = (s: Species) => (lang === "ar" ? s.ar : s.local);
  const sub = (s: Species) => (lang === "en" ? s.en : null);
  return { ready, lang, t, name, sub };
}

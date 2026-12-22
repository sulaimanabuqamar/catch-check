import type { Species } from "@/data/species";

/** Lower-case, no accents or Arabic vowel marks, one form of alef / taa marbuta / yaa, no spaces or dashes,
 *  so "Pink ear", "pink-ear", "الشعرى" and "شعري" all find their fish. */
export function fold(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "") // Latin accents, Arabic tashkeel, tatweel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/** The fish whose local, Arabic, English or Latin name contains the search. */
export function searchSpecies(list: Species[], q: string) {
  const k = fold(q);
  if (!k) return list;
  return list.filter((s) => [s.local, s.ar, s.en ?? "", s.latin ?? ""].some((n) => fold(n).includes(k)));
}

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

/** The fish whose local, Arabic, English, Latin or other common name contains the search. */
export function searchSpecies(list: Species[], q: string) {
  const k = fold(q);
  if (!k) return list;
  return list.filter((s) => [s.local, s.ar, s.en ?? "", s.latin ?? "", ...(s.aka ?? [])].some((n) => fold(n).includes(k)));
}

/** A typed number in any digits the phone's keyboard gives: Arabic-Indic (٤٠) and Persian (۴۰) digits become
 *  40, and the Arabic decimal mark or a comma becomes a point. Anything else is dropped. */
export function digits(s: string) {
  return s
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, ".")
    .replace(/[^0-9.]/g, "")
    .replace(/(\..*)\./g, "$1");
}

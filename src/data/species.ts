// Abu Dhabi recreational fishing rules, per species.
// Rule values come ONLY from the sources in ./sources.ts. A null value means
// "not found in the sources we opened" — never "no rule exists".
//
// nameMatch says how the Arabic/local name was paired with the English name:
//  "photo" – same fish pictured on the MOCCAE Decree 580/2015 poster under that local name
//  "name"  – the Arabic name itself says it (e.g. الهامور المخطط = striped grouper)
//  "order" – paired only by position: EAD's English list and Al Ittihad's Arabic list
//            give the same 24 species in the same groups and order. Shown in the app
//            as "name match: check EAD".
//  "none"  – no English name found in any opened source.
// Latin names are standard references (not legal text) and are shown for orientation only.

export type NameMatch = "photo" | "name" | "order" | "none";

export type Species = {
  id: string;
  local: string; // how Abu Dhabi anglers say it, in Latin letters
  ar: string;
  en: string | null;
  latin: string | null;
  nameMatch: NameMatch;
  minCm: number | null; // Ministerial Decree 580/2015 poster
  perPerson: number | null; // EAD factsheet 2023, per pedestrian angler per day
  perBoat: number | null; // EAD factsheet 2023, per boat per day
  limitSource?: string;
  lengthSource?: string;
  protected?: {
    source: string;
    reason: string;
    from?: string; // YYYY-MM-DD inclusive; omitted = always
    to?: string; // YYYY-MM-DD inclusive; omitted = open-ended
  }[];
  exceptions?: { source: string; note: string; from?: string; to?: string }[];
  /** Other common names anglers search by (search only, not shown). */
  aka?: string[];
  /** What to look for in a photo, told to the AI only (never shown). */
  look?: string;
  /** Set when the species is on neither EAD list: allowed with no size or daily limit, per this source. */
  openSource?: string;
};

const FS = "ead-factsheet-2023";
const L580 = "md-580-2015";

export const SPECIES: Species[] = [
  // --- 2 per person / 8 per boat
  { id: "hamour", local: "Hamour", ar: "الهامور", en: "Orange-spotted grouper", latin: "Epinephelus coioides", nameMatch: "photo", minCm: 45, perPerson: 2, perBoat: 8, limitSource: FS, lengthSource: L580 },
  { id: "hamour-suman", local: "Suman", ar: "هامور سمان", en: "Areolate grouper", latin: "Epinephelus areolatus", nameMatch: "photo", minCm: 30, perPerson: 2, perBoat: 8, limitSource: FS, lengthSource: L580 },
  { id: "hamour-mukhatat", local: "Hamour mukhatat", ar: "الهامور المخطط", en: "Striped grouper", latin: "Epinephelus latifasciatus", nameMatch: "name", minCm: null, perPerson: 2, perBoat: 8, limitSource: FS },

  // --- 3 per person / 12 per boat
  { id: "kanaad", local: "Kanaad", ar: "الكنعد", en: "Kingfish", aka: ["Narrow-barred Spanish mackerel"], latin: "Scomberomorus commerson", nameMatch: "order", minCm: null, perPerson: 3, perBoat: 12, limitSource: FS },
  { id: "shaari", local: "Shaari (Sheri)", ar: "الشعري", en: "Spangled emperor", latin: "Lethrinus nebulosus", nameMatch: "photo", minCm: 28, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "zeraidi", local: "Zeraidi", ar: "الزريدي", en: "Golden trevally", latin: "Gnathanodon speciosus", nameMatch: "photo", minCm: 33, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "safi", local: "Safi", ar: "الصافي", en: "White-spotted spinefoot (rabbitfish)", latin: "Siganus canaliculatus", look: "oval body, smooth leathery skin with no scales to see, tiny mouth, low spiny fins along the whole back and belly; dead fish are often plain grey with no spots", nameMatch: "photo", minCm: 24, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "kofer", local: "Kofer", ar: "الكوفر", en: "King soldier bream", latin: "Argyrops spinifer", nameMatch: "photo", minCm: 24, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "gabit", local: "Gabit", ar: "قابط", en: "Goldlined seabream", latin: "Rhabdosargus sarba", nameMatch: "photo", minCm: 25, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "dhila", local: "Dhila", ar: "ضلع", en: "Talang queenfish", latin: "Scomberoides commersonnianus", nameMatch: "order", minCm: null, perPerson: 3, perBoat: 12, limitSource: FS },
  { id: "shekhali", local: "Shekhali", ar: "الشخيلي", en: "Pink ear emperor", latin: "Lethrinus lentjan", nameMatch: "photo", minCm: 28, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "sooli", local: "Sooli", ar: "السولي", en: "Small-tooth emperor", latin: "Lethrinus microdon", nameMatch: "photo", minCm: 28, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "yamah", local: "Yamah", ar: "اليماه", en: "Snub-nose emperor", latin: "Lethrinus borbonicus", nameMatch: "photo", minCm: 24, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "jash-um-al-hala", local: "Jash um al-hala", ar: "جش أم الحلا", en: "Orange-spotted trevally", latin: "Carangoides bajad", nameMatch: "order", minCm: null, perPerson: 3, perBoat: 12, limitSource: FS },
  { id: "jash-sal", local: "Jash Sal", ar: "الجش الصال", en: "Malabar trevally", latin: "Carangoides malabaricus", nameMatch: "photo", minCm: 25, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },
  { id: "jash-zarya", local: "Jash zarya", ar: "جش زرية", en: "Yellow-spotted trevally", latin: "Carangoides fulvoguttatus", nameMatch: "order", minCm: null, perPerson: 3, perBoat: 12, limitSource: FS },
  { id: "bisar", local: "Bisar", ar: "بسار", en: "Needlescaled queenfish", latin: "Scomberoides tol", nameMatch: "order", minCm: null, perPerson: 3, perBoat: 12, limitSource: FS },
  { id: "sekal", local: "Sekal (cobia)", ar: "سكل", en: "Cobia", latin: "Rachycentron canadum", nameMatch: "photo", minCm: 60, perPerson: 3, perBoat: 12, limitSource: FS, lengthSource: L580 },

  // --- 4 per person / 16 per boat
  { id: "faskar", local: "Faskar", ar: "الفسكر", en: "Two-bar seabream", latin: "Acanthopagrus bifasciatus", nameMatch: "photo", minCm: 27, perPerson: 4, perBoat: 16, limitSource: FS, lengthSource: L580 },
  { id: "jid", local: "Jid", ar: "الجد", en: "Pickhandle barracuda", latin: "Sphyraena jello", nameMatch: "order", minCm: null, perPerson: 4, perBoat: 16, limitSource: FS },

  // --- 5 per person / 20 per boat
  {
    id: "badah", local: "Badah", ar: "البدح", en: "Longtail silver biddy", latin: "Gerres longirostris", nameMatch: "photo",
    minCm: 23, perPerson: 5, perBoat: 20, limitSource: FS, lengthSource: L580,
    protected: [{ source: "uae-fishing-practices", reason: "Ministerial Decree No. 135 of 2017 bans fishing and marketing Badah in Abu Dhabi. The 2026 exception (Decision No. 75 of 2026) covers 2026 only.", from: "2027-01-01" }],
    exceptions: [{ source: "ead-74-75-2026", note: "Allowed for the rest of 2026 under Ministerial Decision No. 75 of 2026 — a temporary exception, not a permanent lifting of the ban.", to: "2026-12-31" }],
  },
  { id: "yanam", local: "Yanam", ar: "الينم", en: "Sordid sweetlips", latin: "Plectorhinchus sordidus", nameMatch: "photo", minCm: 26, perPerson: 5, perBoat: 20, limitSource: FS, lengthSource: L580 },

  // --- 10 per person / 40 per boat
  { id: "nisar", local: "Nisar", ar: "النيسر", en: "Ehrenberg's snapper", latin: "Lutjanus ehrenbergii", nameMatch: "order", minCm: null, perPerson: 10, perBoat: 40, limitSource: FS },
  { id: "aqlah", local: "Aqlah", ar: "العقلاه", en: "Black-spot snapper", latin: "Lutjanus fulviflamma", nameMatch: "order", minCm: null, perPerson: 10, perBoat: 40, limitSource: FS },

  // --- Protected for recreational fishers in Abu Dhabi
  {
    id: "farsh", local: "Farsh", ar: "الفرش", en: "Painted sweetlips", latin: "Diagramma pictum", nameMatch: "photo",
    minCm: 36, perPerson: null, perBoat: null, lengthSource: L580,
    protected: [{ source: FS, reason: "EAD lists painted sweetlips among species recreational anglers may not catch, trade, keep or damage. The national length chart also lists Farsh at 36 cm, but for recreational anglers in Abu Dhabi EAD's list says do not keep it at any size." }],
  },

  // --- Prohibited for recreational anglers in Abu Dhabi (EAD factsheet 2023, "It is prohibited to catch,
  //     trade, keep or cause damage to"). Arabic names are standard names, not from the factsheet.
  ...(
    [
      ["shark", "Shark (all kinds)", "القرش", "Carcharhinus spp. and others"],
      ["ray", "Ray (all kinds)", "اللخمة", null],
      ["sailfish", "Sailfish", "سمكة الشراع", "Istiophorus platypterus"],
      ["parrotfish", "Yellowscale parrotfish", "سمكة الببغاء", "Scarus ghobban"],
      ["yellowfin-hind", "Yellowfin hind", "هامور أصفر الزعانف", "Cephalopholis hemistiktos"],
    ] as const
  ).map(
    ([id, en, ar, latin]): Species => ({
      id, local: en, ar, en, latin, nameMatch: "order",
      minCm: null, perPerson: null, perBoat: null,
      protected: [{ source: FS, reason: `EAD lists ${en.toLowerCase()} among the living aquatic resources recreational anglers may not catch, trade, keep or damage.` }],
    }),
  ),

  // --- Common Abu Dhabi catches on NEITHER list. EAD's factsheet allows "the fishing of all types of
  //     fish except for (24) types" with daily limits; these are not among the 24, not prohibited, and
  //     have no length on the Decree 580/2015 chart → open, shown as "no size or daily limit".
  ...(
    [
      // Hedi (also Hidi) is the market name for the same goatfish
      ["sultan-ibrahim", "Sultan Ibrahim (Hedi)", "سلطان إبراهيم", "Goatfish", "Mullidae", ["Hidi"]],
      // Arabic names as Al Ittihad (حلوايوه, 29 Apr 2010) and UAE fish shops (بياح) write them
      ["biah", "Biah", "بياح", "Mullet", "Mugilidae", ["البياح"]],
      ["halwayoo", "Halwayoo", "حلوايوه", "Amberjack", "Seriolina nigrofasciata, Seriola dumerili", ["الحلوايوه"]],
      ["kawakawa", "Kawakawa (tuna)", "التونة الصغيرة", "Kawakawa (little tunny)", "Euthynnus affinis"],
      ["yellowfin-tuna", "Yellowfin tuna", "التونة صفراء الزعانف", "Yellowfin tuna", "Thunnus albacares"],
      ["dorado", "Dorado", "الدورادو", "Mahi-mahi (dolphinfish)", "Coryphaena hippurus"],
      ["great-barracuda", "Great barracuda", "الباراكودا الكبيرة", "Great barracuda", "Sphyraena barracuda"],
    ] as [string, string, string, string, string, string[]?][]
  ).map(
    ([id, local, ar, en, latin, aka]): Species => ({
      id, local, ar, en, latin, aka, nameMatch: "none",
      minCm: null, perPerson: null, perBoat: null, openSource: FS,
    }),
  ),

  // --- On the Decree 580/2015 length poster, no daily limit on EAD's list.
  // English name not given on the poster, so not shown.
  { id: "senksar", local: "Senksar", ar: "سنكسر", en: null, latin: null, nameMatch: "none", minCm: 35, perPerson: null, perBoat: null, lengthSource: L580 },
  { id: "hamra", local: "Hamra", ar: "حمرا", en: null, latin: null, nameMatch: "none", minCm: 35, perPerson: null, perBoat: null, lengthSource: L580 },
  { id: "gain", local: "Gain", ar: "القين", en: null, latin: null, nameMatch: "none", minCm: 30, perPerson: null, perBoat: null, lengthSource: L580 },
  { id: "disco", local: "Disco", ar: "ديسكو", en: null, latin: null, nameMatch: "none", minCm: 30, perPerson: null, perBoat: null, lengthSource: L580 },
  { id: "jash-naimi", local: "Jash Naimi", ar: "الجش نعيمي", en: null, latin: null, nameMatch: "none", minCm: 25, perPerson: null, perBoat: null, lengthSource: L580 },
];

// Prohibited for recreational anglers in Abu Dhabi (EAD factsheet 2023), not fish you'd measure.
export const PROHIBITED_OTHER = [
  "Yellow fin hind",
  "Red coral",
  "Indo-Pacific sailfish",
  "Yellowscale parrotfish",
  "Sharks (all)",
  "Rays (all kinds)",
  "Sea turtles",
  "Whales and dolphins",
  "Dugongs",
  "Coral reefs",
];
// (Sharks, rays, sailfish, yellowscale parrotfish and yellowfin hind are also in SPECIES so anglers can check them.)

export function findSpecies(id: string): Species | undefined {
  return SPECIES.find((s) => s.id === id);
}

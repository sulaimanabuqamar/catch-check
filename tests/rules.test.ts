// Keep / release rules for every fish, checked two ways:
// 1. the app's numbers equal what the sources say (tests/sources-2026-12-23.json, read off the sources themselves);
// 2. the verdict changes exactly at each rule's edge (minimum length, daily limit, protected, Badah's dates).
// run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SPECIES } from "../src/data/species.ts";
import { SOURCES } from "../src/data/sources.ts";
import { check, tooClose } from "../src/lib/verdict.ts";

const SRC = JSON.parse(readFileSync(new URL("./sources-2026-12-23.json", import.meta.url), "utf8"));
const byId = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
const DAY = "2026-12-23";

// how each name on the EAD factsheet maps to the app's fish
const EAD_NAMES: Record<string, string> = {
  "Orange spotted grouper": "hamour", "Areolate grouper": "hamour-suman", "Striped grouper": "hamour-mukhatat",
  Kingfish: "kanaad", "Spangled emperor": "shaari", "Golden trevally": "zeraidi", "White-spotted spinefoot": "safi",
  "King soldier bream": "kofer", "Goldlined seabream": "gabit", "Talang queenfish": "dhila", "Pink ear emperor": "shekhali",
  "Small tooth emperor": "sooli", "Snub nose emperor": "yamah", "Orange spotted trevally": "jash-um-al-hala",
  "Malabar trevally": "jash-sal", "Yellow spotted trevally": "jash-zarya", "Needlescaled queenfish": "bisar", Cobia: "sekal",
  "Two bar seabream": "faskar", "Pickhandle barracuda": "jid", "Longtail silver biddy": "badah", "Sordid sweetlips": "yanam",
  "Ehrenberg's snapper": "nisar", "Black spot snapper": "aqlah",
};
// how each name on the Decree 580/2015 poster maps to the app's fish
const POSTER_NAMES: Record<string, string> = {
  Farsh: "farsh", Hamour: "hamour", Sekal: "sekal", Zeraidi: "zeraidi", Senksar: "senksar", Hamra: "hamra",
  Gain: "gain", Suman: "hamour-suman", Disco: "disco", Faskar: "faskar", Shekhali: "shekhali", Sooli: "sooli",
  Sheri: "shaari", Gabit: "gabit", "Jash Naimi": "jash-naimi", "Jash Sal": "jash-sal", Yanam: "yanam",
  Badha: "badah", Kofer: "kofer", Safi: "safi", Yamah: "yamah",
};
const PROHIBITED_IDS: Record<string, string> = {
  "Painted sweetlips": "farsh", "Yellow fin hind": "yellowfin-hind", "Indo-pacific sailfish": "sailfish",
  "Yellowscale parrotfish": "parrotfish", Sharks: "shark", "Ray with there all kinds": "ray",
};

test("every daily limit equals the EAD factsheet (24 fish)", () => {
  const limits = SRC["ead-factsheet-2023"].dailyLimits;
  assert.equal(Object.keys(limits).length, 24);
  for (const [name, [person, boat]] of Object.entries(limits) as [string, [number, number]][]) {
    const s = byId[EAD_NAMES[name]];
    assert.ok(s, `no fish in the app for "${name}"`);
    assert.equal(s.perPerson, person, `${name} per person`);
    assert.equal(s.perBoat, boat, `${name} per boat`);
    assert.equal(s.limitSource, "ead-factsheet-2023");
  }
  const withLimit = SPECIES.filter((s) => s.perPerson !== null).map((s) => s.id).sort();
  assert.deepEqual(withLimit, Object.values(EAD_NAMES).sort(), "a fish has a daily limit that is not on the factsheet");
});

test("every minimum length equals the Decree 580/2015 poster (21 fish)", () => {
  const mins = SRC["md-580-2015"].minimumCm;
  assert.equal(Object.keys(mins).length, 21);
  for (const [name, cm] of Object.entries(mins) as [string, number][]) {
    const s = byId[POSTER_NAMES[name]];
    assert.ok(s, `no fish in the app for "${name}"`);
    assert.equal(s.minCm, cm, `${name} minimum`);
    assert.equal(s.lengthSource, "md-580-2015");
  }
  const withMin = SPECIES.filter((s) => s.minCm !== null).map((s) => s.id).sort();
  assert.deepEqual(withMin, Object.values(POSTER_NAMES).sort(), "a fish has a minimum length that is not on the poster");
});

test("the open fish are on neither factsheet list nor the poster, and point to the factsheet", () => {
  const open = SPECIES.filter((s) => s.openSource);
  assert.deepEqual(open.map((s) => s.id).sort(), ["biah", "dorado", "great-barracuda", "halwayoo", "kawakawa", "sultan-ibrahim", "yellowfin-tuna"]);
  const named = [...Object.keys(SRC["ead-factsheet-2023"].dailyLimits), ...SRC["ead-factsheet-2023"].prohibited, ...Object.keys(SRC["md-580-2015"].minimumCm)].join(" ");
  for (const w of ["mullet", "amberjack", "goatfish", "biah", "halwa", "sultan"]) assert.ok(!named.toLowerCase().includes(w), w);
  for (const s of open) assert.deepEqual([s.openSource, s.minCm, s.perPerson, s.perBoat, check(s, 30, 0, DAY).type], ["ead-factsheet-2023", null, null, null, "KEEP"], s.id);
  assert.equal(SPECIES.length, 42);
});

test("every fish the factsheet prohibits is PROTECTED at any size", () => {
  for (const [name, id] of Object.entries(PROHIBITED_IDS)) {
    assert.ok(SRC["ead-factsheet-2023"].prohibited.includes(name), name);
    for (const cm of [5, 50, 200]) assert.equal(check(byId[id], cm, 0, DAY).type, "PROTECTED", `${name} at ${cm} cm`);
  }
});

test("every rule shown points to a source the app lists", () => {
  for (const s of SPECIES) {
    for (const id of [s.limitSource, s.lengthSource, s.openSource, ...(s.protected ?? []).map((p) => p.source), ...(s.exceptions ?? []).map((e) => e.source)])
      if (id) assert.ok(SOURCES[id], `${s.id}: unknown source ${id}`);
    for (const line of check(s, 100, 0, DAY).rules) assert.ok(SOURCES[line.source], `${s.id}: rule without a listed source`);
  }
});

for (const s of SPECIES) {
  test(`${s.id}: keep or release at the edges`, () => {
    const prot = s.protected?.some((p) => (!p.from || DAY >= p.from) && (!p.to || DAY <= p.to));
    if (prot) {
      assert.equal(check(s, 999, 0, DAY).type, "PROTECTED");
      return;
    }
    if (s.minCm !== null) {
      assert.equal(check(s, s.minCm - 0.5, 0, DAY).type, "RELEASE", `${s.minCm - 0.5} cm`);
      assert.equal(check(s, s.minCm, 0, DAY).type, "KEEP", `${s.minCm} cm (at the minimum)`);
    }
    const ok = (s.minCm ?? 20) + 10;
    if (s.perPerson !== null) {
      assert.equal(check(s, ok, s.perPerson - 1, DAY).type, "KEEP", `${s.perPerson - 1} already kept`);
      assert.equal(check(s, ok, s.perPerson, DAY).type, "LIMIT", `${s.perPerson} already kept`);
    } else {
      assert.equal(check(s, ok, 50, DAY).type, "KEEP", "no daily limit");
    }
  });
}

test("Badah: allowed to 31 Dec 2026 (Decision 75/2026), protected from 1 Jan 2027 (Decree 135/2017)", () => {
  assert.equal(check(byId.badah, 30, 0, "2026-12-31").type, "KEEP");
  assert.equal(check(byId.badah, 30, 0, "2027-01-01").type, "PROTECTED");
});

test("fish search finds a fish however its name is typed", async () => {
  const { searchSpecies } = await import("../src/lib/search.ts");
  const ids = (q: string) => searchSpecies(SPECIES, q).map((s) => s.id);
  assert.ok(ids("شعري").includes("shaari"), "شعري");
  assert.ok(ids("الشعرى").includes("shaari"), "الشعرى (alif maqsura)");
  assert.ok(ids("هامور").includes("hamour"), "هامور");
  assert.ok(ids("pink-ear").includes("shekhali"), "pink-ear");
  assert.ok(ids("Lethrinus nebulosus").includes("shaari"), "Latin name");
  assert.ok(ids("grouper").includes("hamour"), "grouper");
  assert.ok(ids("spanish mackerel").includes("kanaad"), "Spanish mackerel");
  for (const q of ["Hedi", "Hidi", "goatfish", "Sultan Ibrahim", "سلطان"]) assert.ok(ids(q).includes("sultan-ibrahim"), q);
  for (const q of ["Biah", "Bia h", "mullet", "بياح", "البياح"]) assert.ok(ids(q).includes("biah"), q);
  for (const q of ["Halwa", "Halwayo", "Halwayoo", "amberjack", "حلوايوه", "الحلوايوه"]) assert.ok(ids(q).includes("halwayoo"), q);
  assert.equal(ids("").length, SPECIES.length);
});

test("a length typed in Arabic digits is read", async () => {
  const { digits } = await import("../src/lib/search.ts");
  assert.equal(digits("٤٠"), "40");
  assert.equal(digits("٤٥٫٥"), "45.5");
  assert.equal(digits("۳۸"), "38");
  assert.equal(digits("38,5"), "38.5");
  assert.equal(digits("40 cm"), "40");
  assert.equal(digits("4.5.6"), "4.56");
});

test("Arabic counts on the owner's page agree with the number", async () => {
  const { DICT } = await import("../src/lib/i18n.ts");
  assert.equal(DICT.ar.fleetSummary(1, 1), "فحص واحد، سمكة واحدة");
  assert.equal(DICT.ar.fleetSummary(2, 2), "فحصان، سمكتان");
  assert.equal(DICT.ar.fleetSummary(3, 5), "3 فحوص، 5 سمكات");
  assert.equal(DICT.ar.fleetSummary(12, 40), "12 فحصًا، 40 سمكة");
});

test("Measure it: from the minimum up to less than 1.1 times it, for every fish with a minimum", () => {
  const hamour = byId["hamour"];
  assert.deepEqual([44.5, 45, 49, 49.5, 55, null].map((cm) => tooClose(hamour, cm)), [false, true, true, false, false, false]);
  for (const s of SPECIES) {
    if (s.minCm === null) {
      assert.equal(tooClose(s, 30), false, s.id);
      continue;
    }
    assert.equal(tooClose(s, s.minCm - 0.5), false, s.id);
    assert.equal(tooClose(s, s.minCm), true, s.id);
    assert.equal(tooClose(s, (s.minCm * 11) / 10), false, s.id);
  }
});

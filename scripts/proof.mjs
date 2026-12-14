// Testing proof for the Tatweer M3 submission: npm run proof
// Reads the beta database and writes docs/testing.md and docs/testing-anonymous.csv.
// One row per tester. Team devices (opened with ?t=internal) are left out unless --team is given.
// No names or emails are ever read: only the user id (shown as T1, T2, …), which is never printed.
//
//   npm run proof                      real testers only -> docs/
//   npm run proof -- --team --out .cand/proof-test   include team devices, write somewhere else
import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

const args = process.argv.slice(2);
const TEAM = args.includes("--team");
const OUT = args.includes("--out") ? args[args.indexOf("--out") + 1] : "docs";

if (!process.env.DATABASE_URL && fs.existsSync(".env.local")) {
  for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) {
    const m = l.match(/^([A-Z_]+)="?([^"]*)"?$/);
    if (m) process.env[m[1]] ??= m[2];
  }
}
if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is not set (run `vercel env pull .env.local` first).",
  );
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);

const users = await sql`
  SELECT id, created_at, lang, country, region, device, os, internal
  FROM app_users WHERE (${TEAM} OR NOT internal) ORDER BY created_at`;
const ids = users.map((u) => u.id);
const events = ids.length
  ? await sql`
      SELECT user_id, ts, screen, name, details FROM app_events
      WHERE user_id = ANY(${ids}) ORDER BY ts, id`
  : [];
const byUser = new Map(ids.map((id) => [id, []]));
for (const e of events) byUser.get(e.user_id)?.push(e);

const day = (d) =>
  new Date(d).toLocaleDateString("en-GB", {
    timeZone: "Asia/Dubai",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const clean = (s) =>
  s == null
    ? ""
    : String(s).replace(EMAIL, "[email]").replace(/\s+/g, " ").trim();
const WHO = {
  fish_uae: "Fishes in the UAE",
  fish_sometimes: "Fishes sometimes",
  knows_angler: "Doesn't fish, knows someone who does",
  other: "Other",
};
const STEPS = [
  ["signup", "signed up"],
  ["photo_taken", "took a photo"],
  ["ai_ok", "got an AI reading"],
  ["verdict", "got a verdict"],
  ["answer", "answered the question"],
  ["feedback", "left feedback"],
];

const rows = [];
let n = 0;
for (const u of users) {
  const ev = byUser.get(u.id) ?? [];
  const real = (e) => !(e.details && e.details.demo);
  const has = new Set(ev.filter(real).map((e) => e.name));
  if (ev.some((e) => e.name === "ai_result" && e.details?.ok)) has.add("ai_ok");
  if (has.has("kept_choice") || has.has("proof_answer")) has.add("answer");
  const reached = STEPS.filter(([k]) => has.has(k)).map(([, l]) => l);

  const verdicts = ev
    .filter((e) => e.name === "verdict" && real(e))
    .map((e) => e.details);
  const fb = ev.filter((e) => e.name === "feedback").map((e) => e.details);
  const prof =
    [...fb].reverse().find((d) => d.who || d.fromDhafra != null) ?? {};
  const rated = fb.filter((d) => d.rating != null);
  const errors = ev
    .filter((e) => e.name === "error")
    .map((e) => clean(`${e.details?.kind ?? ""}: ${e.details?.message ?? ""}`));
  const aiReq = ev.filter((e) => e.name === "ai_result");

  n++;
  rows.push({
    tester: `T${n}`,
    role: WHO[prof.who] ?? "Not answered",
    from_al_dhafra:
      prof.fromDhafra === true
        ? "Yes"
        : prof.fromDhafra === false
          ? "No"
          : "Not answered",
    date: day(u.created_at),
    language: u.lang === "ar" ? "Arabic" : u.lang === "en" ? "English" : "",
    device: [u.device, u.os].filter(Boolean).join(", "),
    country: [u.country, u.region].filter(Boolean).join(" "),
    steps_reached: reached.join(" > ") || "opened only",
    checks: verdicts.length,
    ai_readings: `${aiReq.filter((e) => e.details?.ok).length} of ${aiReq.length}`,
    ai_vs_final: verdicts
      .map((d) =>
        d.aiLength != null || d.aiSpecies
          ? `AI ${d.aiSpecies ?? "no fish"} ${d.aiLength ?? "?"} cm -> ${d.speciesId} ${d.lengthCm ?? "?"} cm${d.lengthEdited || d.speciesChanged ? " (changed)" : ""}`
          : `typed ${d.speciesId} ${d.lengthCm ?? "?"} cm`,
      )
      .join("; "),
    verdicts: verdicts.map((d) => d.verdict).join(", "),
    rating: rated.length ? String(rated[rated.length - 1].rating) : "",
    what_went_wrong: fb
      .map((d) => clean(d.wrong))
      .filter(Boolean)
      .join(" / "),
    what_would_you_add: fb
      .map((d) => clean(d.add))
      .filter(Boolean)
      .join(" / "),
    errors: errors.length
      ? `${errors.length}: ${[...new Set(errors)].join(" / ")}`
      : "0",
    _v: verdicts,
    _team: u.internal,
  });
}

// totals
const allV = rows.flatMap((r) => r._v);
const withAiLen = allV.filter((d) => d.aiLength != null && d.lengthCm != null);
const diffs = withAiLen.map((d) => Math.abs(d.lengthCm - d.aiLength));
const within1 = diffs.filter((x) => x <= 1).length;
const aiSp = allV.filter((d) => d.aiSpecies);
const spKept = aiSp.filter((d) => !d.speciesChanged).length;
const ratings = rows.map((r) => Number(r.rating)).filter((x) => x > 0);
const count = (k, v) => rows.filter((r) => r[k] === v).length;
const avg = (a) =>
  a.length ? (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : "none";
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "none");

// csv
const COLS = [
  "tester",
  "role",
  "from_al_dhafra",
  "date",
  "language",
  "device",
  "country",
  "steps_reached",
  "checks",
  "ai_readings",
  "ai_vs_final",
  "verdicts",
  "rating",
  "what_went_wrong",
  "what_would_you_add",
  "errors",
];
const q = (v) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv =
  "﻿" +
  [COLS.join(","), ...rows.map((r) => COLS.map((c) => q(r[c])).join(","))].join(
    "\r\n",
  ) +
  "\r\n";

// markdown
const now = new Date().toLocaleString("en-GB", {
  timeZone: "Asia/Dubai",
  dateStyle: "medium",
  timeStyle: "short",
});
const esc = (s) => String(s ?? "").replace(/\|/g, "/");
let md = `# Testing: who tested Catch Check and what they said

Generated ${now} (UAE time) by \`npm run proof\` from the beta database${TEAM ? ", **including team devices (test run, not proof)**" : ". Team devices are left out"}.
Testers are shown as T1, T2, … in sign-up order. No names or emails appear here; a role is enough.
The same data is in [testing-anonymous.csv](testing-anonymous.csv).

## Totals

| | |
|---|---|
| Testers | ${rows.length} |
| Fish in the UAE / fish sometimes / know an angler / other / not answered | ${count("role", WHO.fish_uae)} / ${count("role", WHO.fish_sometimes)} / ${count("role", WHO.knows_angler)} / ${count("role", WHO.other)} / ${count("role", "Not answered")} |
| From Al Dhafra | ${count("from_al_dhafra", "Yes")} (no: ${count("from_al_dhafra", "No")}, not answered: ${count("from_al_dhafra", "Not answered")}) |
| Fish checked (demo mode not counted) | ${allV.length} |
| Checks with an AI length | ${withAiLen.length} |
| AI length kept by the tester (not changed) | ${withAiLen.length ? pct(withAiLen.filter((d) => !d.lengthEdited).length, withAiLen.length) : "none yet"} |
| AI length within 1 cm of the final length | ${withAiLen.length ? `${pct(within1, withAiLen.length)} (average difference ${avg(diffs)} cm)` : "none yet"} |
| AI fish kept by the tester (not changed) | ${aiSp.length ? `${pct(spKept, aiSp.length)} of ${aiSp.length}` : "none yet"} |
| Verdicts | ${["KEEP", "RELEASE", "CLOSED", "PROTECTED", "LIMIT"].map((v) => `${v} ${allV.filter((d) => d.verdict === v).length}`).join(", ")} |
| Average rating (1 to 5) | ${ratings.length ? `${avg(ratings)} from ${ratings.length} ratings` : "none yet"} |
| Testers who hit an error | ${rows.filter((r) => r.errors !== "0").length} |

"Final length" is the length the tester checked with. The AI is right when the tester had no reason to change it.

## Each tester

| Tester | Who | Al Dhafra | Date | Steps reached | AI vs final | Verdict | Rating |
|---|---|---|---|---|---|---|---|
${rows.map((r) => `| ${r.tester} | ${esc(r.role)} | ${r.from_al_dhafra} | ${r.date} | ${esc(r.steps_reached)} | ${esc(r.ai_vs_final) || "no check"} | ${r.verdicts || ""} | ${r.rating} |`).join("\n")}

## What each tester wrote

${
  rows
    .map((r) => {
      const lines = [];
      if (r.what_went_wrong)
        lines.push(`- What went wrong: "${r.what_went_wrong}"`);
      if (r.what_would_you_add)
        lines.push(`- What they would add: "${r.what_would_you_add}"`);
      if (r.errors !== "0") lines.push(`- Errors: ${r.errors}`);
      if (!lines.length) lines.push("- No written feedback.");
      return `**${r.tester}** (${r.role.toLowerCase()}, ${r.from_al_dhafra === "Yes" ? "from Al Dhafra" : r.from_al_dhafra === "No" ? "not from Al Dhafra" : "Al Dhafra not answered"})\n\n${lines.join("\n")}`;
    })
    .join("\n\n") || "No testers yet."
}
`;

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "testing.md"), md);
fs.writeFileSync(path.join(OUT, "testing-anonymous.csv"), csv);
console.log(
  `${rows.length} testers (${TEAM ? "team included" : "team left out"}), ${allV.length} checks -> ${OUT}/testing.md, ${OUT}/testing-anonymous.csv`,
);

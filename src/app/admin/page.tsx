// Anonymous counts for the harm-reduction evidence. Read-only, aggregates only.
import { Suspense } from "react";
import { connection } from "next/server";
import { db, ensureTable } from "@/lib/db";
import { findSpecies } from "@/data/species";

export const metadata = { title: "Counts — Catch Check", robots: { index: false } };

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Anonymous counts</h1>
      <Suspense fallback={<p className="text-ink-soft">Loading counts…</p>}>
        <Counts />
      </Suspense>
    </div>
  );
}

type Row = { kind: string; verdict: string; would_have_kept: boolean | null; n: number };
type SpeciesRow = { species_id: string; released: number; yes: number };
type DayRow = { day: string; checks: number; released: number; yes: number };

async function Counts() {
  await connection();
  const sql = db();
  if (!sql) return <p>The counter database is not connected.</p>;
  await ensureTable(sql);

  const rows = (await sql`
    SELECT kind, verdict, would_have_kept, count(*)::int AS n
    FROM events GROUP BY kind, verdict, would_have_kept`) as Row[];
  const bySpecies = (await sql`
    SELECT species_id,
      count(*) FILTER (WHERE kind = 'check' AND verdict <> 'KEEP')::int AS released,
      count(*) FILTER (WHERE kind = 'answer' AND would_have_kept)::int AS yes
    FROM events GROUP BY species_id
    HAVING count(*) FILTER (WHERE kind = 'check' AND verdict <> 'KEEP') > 0
    ORDER BY released DESC LIMIT 15`) as SpeciesRow[];
  const byDay = (await sql`
    SELECT to_char(day, 'YYYY-MM-DD') AS day,
      count(*) FILTER (WHERE kind = 'check')::int AS checks,
      count(*) FILTER (WHERE kind = 'check' AND verdict <> 'KEEP')::int AS released,
      count(*) FILTER (WHERE kind = 'answer' AND would_have_kept)::int AS yes
    FROM events WHERE day > current_date - 14 GROUP BY day ORDER BY day DESC`) as DayRow[];

  const sum = (f: (r: Row) => boolean) => rows.filter(f).reduce((a, r) => a + r.n, 0);
  const checks = sum((r) => r.kind === "check");
  const released = sum((r) => r.kind === "check" && r.verdict !== "KEEP");
  const yes = sum((r) => r.kind === "answer" && r.would_have_kept === true);
  const no = sum((r) => r.kind === "answer" && r.would_have_kept === false);

  const stat = (n: number, label: string) => (
    <div>
      <dd className="text-4xl font-bold">{n}</dd>
      <dt className="text-ink-soft">{label}</dt>
    </div>
  );

  return (
    <>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
        {stat(checks, "fish checked")}
        {stat(released, "told to release")}
        {stat(yes, "would have kept it (saved)")}
        {stat(no, "would have released anyway")}
      </dl>
      <p className="text-ink-soft">
        Counts only checks from people who agreed to share anonymous answers. Demo mode never sends anything.
      </p>

      <section>
        <h2 className="mb-2 text-lg font-bold">By fish</h2>
        {bySpecies.length === 0 ? (
          <p className="text-ink-soft">No release verdicts yet.</p>
        ) : (
          <table className="w-full text-start">
            <thead className="text-sm text-ink-soft">
              <tr>
                <th className="py-1 text-start font-normal">Fish</th>
                <th className="py-1 text-end font-normal">Release verdicts</th>
                <th className="py-1 text-end font-normal">Saved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bySpecies.map((r) => (
                <tr key={r.species_id}>
                  <td className="py-2">{findSpecies(r.species_id)?.local ?? r.species_id}</td>
                  <td className="py-2 text-end">{r.released}</td>
                  <td className="py-2 text-end font-bold">{r.yes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Last 14 days</h2>
        {byDay.length === 0 ? (
          <p className="text-ink-soft">No checks yet.</p>
        ) : (
          <table className="w-full">
            <thead className="text-sm text-ink-soft">
              <tr>
                <th className="py-1 text-start font-normal">Day</th>
                <th className="py-1 text-end font-normal">Checks</th>
                <th className="py-1 text-end font-normal">Release</th>
                <th className="py-1 text-end font-normal">Saved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {byDay.map((r) => (
                <tr key={r.day}>
                  <td className="py-2">{r.day}</td>
                  <td className="py-2 text-end">{r.checks}</td>
                  <td className="py-2 text-end">{r.released}</td>
                  <td className="py-2 text-end font-bold">{r.yes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

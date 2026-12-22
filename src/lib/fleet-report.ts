// The owner's catch report: per boat and per day, from the checks fishermen agreed to share.
import { type Sql } from "./db";
import { companyOf } from "./fleet";
import { findSpecies } from "@/data/species";

export type Row = {
  id: string;
  boat_id: string;
  boat_name: string;
  user_key: string;
  day: string;
  ts: string;
  kind: string;
  species: string | null;
  length_cm: number | null;
  result: string | null;
  action: string | null;
  batch_id: string | null;
};

export async function rowsFor(sql: Sql, ownerKey: string, days = 30) {
  const c = await companyOf(sql, ownerKey);
  if (!c) return null;
  const since = new Date(Date.now() - days * 86400_000 + 4 * 3600_000).toISOString().slice(0, 10);
  const rows = (await sql`
    SELECT f.id, f.boat_id, b.name AS boat_name, f.user_key, f.day, f.ts, f.kind, f.species, f.length_cm,
           f.result, f.action, f.batch_id
    FROM fleet_checks f JOIN fleet_boats b ON b.id = f.boat_id
    WHERE b.company_id = ${c.id} AND f.day >= ${since}
    ORDER BY f.day DESC, b.created_at, f.ts`) as Row[];
  // fishermen as "Fisherman 1, 2…" per boat, in the order they joined (no names reach the owner)
  const mem = (await sql`
    SELECT m.user_key, m.boat_id FROM fleet_members m JOIN fleet_boats b ON b.id = m.boat_id
    WHERE b.company_id = ${c.id} ORDER BY m.joined_at`) as { user_key: string; boat_id: string }[];
  const num = new Map<string, number>();
  const per = new Map<string, number>();
  for (const m of mem) {
    const n = (per.get(m.boat_id) ?? 0) + 1;
    per.set(m.boat_id, n);
    num.set(`${m.boat_id}|${m.user_key}`, n);
  }
  for (const r of rows) {
    if (!num.has(`${r.boat_id}|${r.user_key}`)) {
      const n = (per.get(r.boat_id) ?? 0) + 1;
      per.set(r.boat_id, n);
      num.set(`${r.boat_id}|${r.user_key}`, n);
    }
  }
  return { company: c, rows, fisherman: (r: Row) => num.get(`${r.boat_id}|${r.user_key}`) ?? 0 };
}

const UNDER = ["RELEASE", "check"];

export function summarise(rows: Row[]) {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const k = `${r.day}|${r.boat_id}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return [...groups.values()].map((g) => {
    const photos = new Set(g.map((r) => r.batch_id ?? r.id)).size;
    const species: Record<string, number> = {};
    for (const r of g) if (r.species) species[r.species] = (species[r.species] ?? 0) + 1;
    const undersized = g
      .filter((r) => r.result !== null && UNDER.includes(r.result))
      .map((r) => ({ species: r.species, lengthCm: r.length_cm, action: r.action }));
    const protectedFish = g.filter((r) => r.result === "PROTECTED").map((r) => ({ species: r.species, action: r.action }));
    const byHand = g.filter((r) => r.result === "hand").length;
    // kept (not marked released) against the per-boat daily limit
    const kept: Record<string, number> = {};
    for (const r of g) if (r.species && r.action !== "released") kept[r.species] = (kept[r.species] ?? 0) + 1;
    const limits = Object.entries(kept)
      .map(([id, n]) => ({ species: id, n, limit: findSpecies(id)?.perBoat ?? null }))
      .filter((x) => x.limit !== null && x.n > x.limit);
    const limitVerdicts = g.filter((r) => r.result === "LIMIT").length;
    return {
      day: g[0].day,
      boatId: g[0].boat_id,
      boat: g[0].boat_name,
      photos,
      fish: g.length,
      species,
      undersized,
      protectedFish,
      byHand,
      limits,
      limitVerdicts,
    };
  });
}

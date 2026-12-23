// Catch map. POST: one check's 5 km area (never a position), its fish and how many were flagged undersized,
// sent only by phones that turned on location sharing. No user, device or account is stored with it.
// Only areas that touch the sea or the coast are saved or shown.
// GET: every area, from checks older than 24 hours. Team test checks are returned marked as tests.
import { NextResponse } from "next/server";
import { db, ensureSchema, sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { SPECIES } from "@/data/species";
import { touchesSea } from "@/lib/zones";

const IDS = new Set(SPECIES.map((s) => s.id));
let ready: Promise<unknown> | null = null;
function ensureMap(sql: NonNullable<ReturnType<typeof db>>) {
  ready ??= (async () => {
    await ensureSchema(sql);
    await sql`
      CREATE TABLE IF NOT EXISTS map_checks (
        id BIGSERIAL PRIMARY KEY,
        ts TIMESTAMPTZ NOT NULL DEFAULT now(),
        iy INT NOT NULL,
        ix INT NOT NULL,
        kind TEXT NOT NULL,
        species JSONB NOT NULL,
        fish INT NOT NULL,
        flagged INT NOT NULL,
        internal BOOLEAN NOT NULL DEFAULT false
      )`;
    await sql`CREATE INDEX IF NOT EXISTS map_checks_ts ON map_checks (ts)`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  let b: { iy?: unknown; ix?: unknown; kind?: unknown; fish?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const iy = Number(b.iy), ix = Number(b.ix);
  if (!Number.isInteger(iy) || !Number.isInteger(ix) || !Array.isArray(b.fish) || b.fish.length === 0 || b.fish.length > 12)
    return NextResponse.json({ ok: false }, { status: 400 });
  if (!touchesSea(iy, ix)) return NextResponse.json({ ok: false, reason: "inland" }, { status: 422 });
  const species: Record<string, number> = {};
  let flagged = 0;
  for (const f of b.fish as { species?: unknown; flagged?: unknown }[]) {
    if (typeof f?.species === "string" && IDS.has(f.species)) species[f.species] = (species[f.species] ?? 0) + 1;
    if (f?.flagged === true) flagged++;
  }
  try {
    await ensureMap(sql);
    await sql`
      INSERT INTO map_checks (iy, ix, kind, species, fish, flagged, internal)
      VALUES (${iy}, ${ix}, ${b.kind === "batch" ? "batch" : "single"}, ${JSON.stringify(species)}::jsonb, ${(b.fish as unknown[]).length}, ${flagged}, ${clientIds(req).internal})`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function GET() {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  try {
    await ensureMap(sql);
    const rows = (await sql`
      SELECT iy, ix, internal, count(*)::int AS checks, sum(fish)::int AS fish, sum(flagged)::int AS flagged,
             jsonb_agg(species) AS species
      FROM map_checks WHERE ts < now() - interval '24 hours'
      GROUP BY iy, ix, internal`) as { iy: number; ix: number; internal: boolean; checks: number; fish: number; flagged: number; species: Record<string, number>[] }[];
    const zones = rows.filter((r) => touchesSea(r.iy, r.ix)).map((r) => {
      const sp: Record<string, number> = {};
      for (const s of r.species) for (const [k, n] of Object.entries(s)) sp[k] = (sp[k] ?? 0) + n;
      const top = Object.entries(sp).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ id, n }));
      return { iy: r.iy, ix: r.ix, test: r.internal, checks: r.checks, fish: r.fish, flagged: r.flagged, top };
    });
    return NextResponse.json({ ok: true, zones });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

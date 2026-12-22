// A fisherman on a boat shares a checked fish (and later what they did with it) with the owner.
// Ignored for anyone who has not joined a boat.
import { NextResponse } from "next/server";
import { db, sameOrigin, ID_RE } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { userKey } from "@/lib/billing";
import { membership } from "@/lib/fleet";
import { todayUAE } from "@/lib/verdict";

const RESULTS = ["KEEP", "RELEASE", "LIMIT", "PROTECTED", "CLOSED", "check", "hand", "ok"];

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const key = userKey(clientIds(req));
  let b: {
    fish?: { id?: unknown; kind?: unknown; species?: unknown; lengthCm?: unknown; result?: unknown; action?: unknown; batchId?: unknown }[];
  };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!key || !Array.isArray(b.fish) || b.fish.length === 0 || b.fish.length > 12)
    return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const m = await membership(sql, key);
    if (!m) return NextResponse.json({ ok: true, shared: false });
    const day = todayUAE();
    for (const f of b.fish) {
      if (typeof f.id !== "string" || !ID_RE.test(f.id)) continue;
      const action = f.action === "kept" || f.action === "released" ? f.action : null;
      if (f.kind === "action") {
        await sql`UPDATE fleet_checks SET action = ${action} WHERE id = ${f.id} AND user_key = ${key}`;
        continue;
      }
      const kind = f.kind === "batch" ? "batch" : "single";
      const species = typeof f.species === "string" ? f.species.slice(0, 40) : null;
      const len = typeof f.lengthCm === "number" && Number.isFinite(f.lengthCm) ? f.lengthCm : null;
      const result = typeof f.result === "string" && RESULTS.includes(f.result) ? f.result : null;
      const batchId = typeof f.batchId === "string" && ID_RE.test(f.batchId) ? f.batchId : null;
      await sql`
        INSERT INTO fleet_checks (id, boat_id, user_key, day, kind, species, length_cm, result, action, batch_id)
        VALUES (${f.id}, ${m.boat_id}, ${key}, ${day}, ${kind}, ${species}, ${len}, ${result}, ${action}, ${batchId})
        ON CONFLICT (id) DO NOTHING`;
    }
    return NextResponse.json({ ok: true, shared: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

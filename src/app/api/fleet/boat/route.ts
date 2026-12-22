// The owner adds a boat (up to the number of boats on the plan); each boat gets its own invite code.
import { NextResponse } from "next/server";
import { db, sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { planFor, userKey } from "@/lib/billing";
import { companyOf, inviteCode } from "@/lib/fleet";

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const key = userKey(clientIds(req));
  let b: { name?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const name = typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ").slice(0, 40) : "";
  if (!key || name.length < 1) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const c = await companyOf(sql, key);
    const plan = await planFor(sql, key);
    if (!c || plan.tier !== "boat") return NextResponse.json({ ok: false, reason: "tier" }, { status: 402 });
    const n = ((await sql`SELECT count(*)::int AS n FROM fleet_boats WHERE company_id = ${c.id}`) as { n: number }[])[0].n;
    if (n >= plan.boats) return NextResponse.json({ ok: false, reason: "boats" }, { status: 409 });
    for (let i = 0; i < 5; i++) {
      try {
        await sql`INSERT INTO fleet_boats (id, company_id, name, code) VALUES (${crypto.randomUUID()}, ${c.id}, ${name}, ${inviteCode()})`;
        return NextResponse.json({ ok: true });
      } catch {
        /* code taken: try another */
      }
    }
    return NextResponse.json({ ok: false }, { status: 500 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

// The owner's company: create it (Boat plan only) or read it with its boats.
import { NextResponse } from "next/server";
import { db, sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { planFor, userKey } from "@/lib/billing";
import { companyOf, ensureFleet } from "@/lib/fleet";

export async function GET(req: Request) {
  const sql = db();
  const key = userKey(clientIds(req));
  if (!sql || !key) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const plan = await planFor(sql, key);
    const c = await companyOf(sql, key);
    const boats = c
      ? ((await sql`
          SELECT b.id, b.name, b.code, (SELECT count(*)::int FROM fleet_members m WHERE m.boat_id = b.id) AS members
          FROM fleet_boats b WHERE b.company_id = ${c.id} ORDER BY b.created_at`) as {
          id: string;
          name: string;
          code: string;
          members: number;
        }[])
      : [];
    return NextResponse.json({ ok: true, company: c, boats, plan: { tier: plan.tier, boats: plan.boats, left: plan.left, allowance: plan.allowance } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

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
  const name = typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ").slice(0, 60) : "";
  if (!key || name.length < 2) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    await ensureFleet(sql);
    const plan = await planFor(sql, key);
    if (plan.tier !== "boat" || plan.countKey !== key) return NextResponse.json({ ok: false, reason: "tier" }, { status: 402 });
    if (await companyOf(sql, key)) return NextResponse.json({ ok: false, reason: "exists" }, { status: 409 });
    await sql`INSERT INTO fleet_companies (id, owner_key, name) VALUES (${crypto.randomUUID()}, ${key}, ${name})`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

// The owner's dashboard data: per boat and per day.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { userKey } from "@/lib/billing";
import { ensureFleet } from "@/lib/fleet";
import { rowsFor, summarise } from "@/lib/fleet-report";

export async function GET(req: Request) {
  const sql = db();
  const key = userKey(clientIds(req));
  if (!sql || !key) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    await ensureFleet(sql);
    const r = await rowsFor(sql, key);
    if (!r) return NextResponse.json({ ok: true, days: [] });
    return NextResponse.json({ ok: true, days: summarise(r.rows) });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

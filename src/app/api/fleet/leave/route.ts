// A fisherman leaves their boat: nothing more is shared from now on.
import { NextResponse } from "next/server";
import { db, sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { userKey } from "@/lib/billing";
import { ensureFleet } from "@/lib/fleet";

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const key = userKey(clientIds(req));
  if (!key) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    await ensureFleet(sql);
    await sql`DELETE FROM fleet_members WHERE user_key = ${key}`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

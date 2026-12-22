// This person's plan and photos left this month.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { planFor, stripeKey, userKey } from "@/lib/billing";

export async function GET(req: Request) {
  const sql = db();
  const key = userKey(clientIds(req));
  if (!sql || !key) return NextResponse.json({ ok: false }, { status: sql ? 400 : 503 });
  try {
    const p = await planFor(sql, key);
    return NextResponse.json({ ok: true, ...p, countKey: undefined, payments: Boolean(stripeKey()) });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

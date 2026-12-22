// Team test accounts only: the measuring scripts (admin password header) can give a team device a plan
// marked "team-test", so fleet and allowance tests run without a payment. Never for outside users.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { isTestRun, setPlan, userKey } from "@/lib/billing";
import { tier } from "@/lib/plans";

export async function POST(req: Request) {
  const sql = db();
  const ids = clientIds(req);
  const key = userKey(ids);
  if (!sql || !key || !ids.internal || !isTestRun(req)) return NextResponse.json({ ok: false }, { status: 403 });
  let b: { tier?: unknown; boats?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const t = tier(typeof b.tier === "string" ? b.tier : "");
  await setPlan(sql, { key, tier: t.id, boats: Math.max(1, Math.min(50, Number(b.boats) || 1)), status: t.id === "free" ? "canceled" : "team-test" });
  return NextResponse.json({ ok: true });
}

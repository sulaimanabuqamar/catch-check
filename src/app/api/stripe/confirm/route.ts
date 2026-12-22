// After Stripe's page sends the person back: check the session with Stripe and switch the plan on.
// (The webhook does the same, and also handles renewals and cancellations.)
import { NextResponse } from "next/server";
import { db, sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { setPlan, stripe, stripeKey, userKey } from "@/lib/billing";
import { tier } from "@/lib/plans";

export async function POST(req: Request) {
  const sql = db();
  if (!sql || !stripeKey()) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const key = userKey(clientIds(req));
  let b: { session?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!key || typeof b.session !== "string" || !/^cs_test_[A-Za-z0-9]+$/.test(b.session))
    return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const s = await stripe(`checkout/sessions/${b.session}?expand[]=subscription`, "GET");
    if (s.metadata?.user_key !== key) return NextResponse.json({ ok: false }, { status: 403 });
    if (s.status !== "complete") return NextResponse.json({ ok: false, reason: "not paid" }, { status: 409 });
    const sub = s.subscription;
    await setPlan(sql, {
      key,
      tier: tier(s.metadata.tier).id,
      boats: Number(s.metadata.boats) || 1,
      customer: typeof s.customer === "string" ? s.customer : null,
      subscription: sub?.id ?? null,
      status: sub?.status ?? "active",
      periodEnd: sub?.items?.data?.[0]?.current_period_end ?? sub?.current_period_end ?? null,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}

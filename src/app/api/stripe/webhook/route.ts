// Stripe tells us when a test subscription starts, renews, changes or ends.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureBilling, setPlan, verifyWebhook } from "@/lib/billing";
import { tier } from "@/lib/plans";

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sql = db();
  if (!secret || !sql) return NextResponse.json({ ok: false }, { status: 503 });
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("stripe-signature"), secret))
    return NextResponse.json({ ok: false }, { status: 400 });
  let ev: { type: string; livemode?: boolean; data: { object: Record<string, any> } }; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    ev = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (ev.livemode) return NextResponse.json({ ok: true, ignored: "live mode" });
  const o = ev.data.object;
  try {
    await ensureBilling(sql);
    if (ev.type === "checkout.session.completed" && o.metadata?.user_key) {
      await setPlan(sql, {
        key: o.metadata.user_key,
        tier: tier(o.metadata.tier).id,
        boats: Number(o.metadata.boats) || 1,
        customer: o.customer ?? null,
        subscription: o.subscription ?? null,
        status: "active",
      });
    } else if (ev.type.startsWith("customer.subscription.") && o.metadata?.user_key) {
      await setPlan(sql, {
        key: o.metadata.user_key,
        tier: tier(o.metadata.tier).id,
        boats: Number(o.items?.data?.[0]?.quantity ?? o.metadata.boats) || 1,
        customer: o.customer ?? null,
        subscription: o.id,
        status: ev.type === "customer.subscription.deleted" ? "canceled" : String(o.status),
        periodEnd: o.items?.data?.[0]?.current_period_end ?? o.current_period_end ?? null,
      });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

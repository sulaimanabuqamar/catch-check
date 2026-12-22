// Ends the paid plan now (test mode) and goes back to Free.
import { NextResponse } from "next/server";
import { db, sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { ensureBilling, stripe, stripeKey, userKey } from "@/lib/billing";

export async function POST(req: Request) {
  const sql = db();
  if (!sql) return NextResponse.json({ ok: false }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const key = userKey(clientIds(req));
  if (!key) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    await ensureBilling(sql);
    const r = (await sql`SELECT stripe_subscription FROM app_plans WHERE user_key = ${key}`) as {
      stripe_subscription: string | null;
    }[];
    const sub = r[0]?.stripe_subscription;
    if (sub && stripeKey()) await stripe(`subscriptions/${sub}`, "DELETE").catch(() => null);
    await sql`UPDATE app_plans SET status = 'canceled', updated_at = now() WHERE user_key = ${key}`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

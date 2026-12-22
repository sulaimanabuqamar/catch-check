// Starts a Stripe Checkout page (TEST mode: test cards only, no money moves). Apple Pay shows on
// Stripe's own page in Safari with no extra setup.
import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/db";
import { clientIds } from "@/lib/server-events";
import { stripe, stripeKey, userKey } from "@/lib/billing";
import { tier } from "@/lib/plans";

const NAMES = { angler: "Catch Check Angler", fisherman: "Catch Check Fisherman", boat: "Catch Check Boat (per boat)" };

export async function POST(req: Request) {
  if (!stripeKey()) return NextResponse.json({ ok: false, reason: "payments off" }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403 });
  const key = userKey(clientIds(req));
  let b: { tier?: unknown; boats?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const t = tier(typeof b.tier === "string" ? b.tier : "");
  if (!key || t.id === "free") return NextResponse.json({ ok: false }, { status: 400 });
  const boats = t.perBoat ? Math.min(50, Math.max(1, Math.floor(Number(b.boats) || 1))) : 1;
  const origin = new URL(req.url).origin;
  try {
    const s = await stripe("checkout/sessions", "POST", {
      mode: "subscription",
      line_items: {
        0: {
          quantity: boats,
          price_data: {
            currency: "aed",
            unit_amount: Math.round(t.priceAed * 100),
            recurring: { interval: "month" },
            product_data: { name: NAMES[t.id as keyof typeof NAMES] },
          },
        },
      },
      client_reference_id: key,
      metadata: { user_key: key, tier: t.id, boats },
      subscription_data: { metadata: { user_key: key, tier: t.id, boats } },
      success_url: `${origin}/plans?session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/plans`,
    });
    return NextResponse.json({ ok: true, url: s.url });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}

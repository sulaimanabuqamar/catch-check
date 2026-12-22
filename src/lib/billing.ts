// Plans and photo counts on the server (Neon). Stripe runs in TEST mode only: no money moves.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { type Sql, ensureSchema } from "./db";
import type { clientIds } from "./server-events";
import { PLANS_ON, monthUAE, photosFor, tier, type TierId, usesFor } from "./plans";

type Ids = ReturnType<typeof clientIds>;

let ready: Promise<unknown> | null = null;
export function ensureBilling(sql: Sql) {
  ready ??= (async () => {
    await ensureSchema(sql);
    await sql`
      CREATE TABLE IF NOT EXISTS app_plans (
        user_key TEXT PRIMARY KEY,
        tier TEXT NOT NULL,
        boats INT NOT NULL DEFAULT 1,
        stripe_customer TEXT,
        stripe_subscription TEXT,
        status TEXT NOT NULL,
        period_end TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS app_usage (
        id BIGSERIAL PRIMARY KEY,
        user_key TEXT NOT NULL,
        month TEXT NOT NULL,
        ts TIMESTAMPTZ NOT NULL DEFAULT now(),
        kind TEXT NOT NULL,
        internal BOOLEAN NOT NULL DEFAULT false
      )`;
    await sql`CREATE INDEX IF NOT EXISTS app_usage_key ON app_usage (user_key, month)`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/** Who a photo counts against: the signed-up user, or this phone before sign-up. */
export const userKey = (ids: Ids) => ids.userId ?? (ids.deviceId ? `d:${ids.deviceId}` : null);

export type PlanState = {
  tier: TierId;
  boats: number;
  allowance: number;
  used: number;
  left: number;
  month: string;
  /** where the photos are counted: the person, or the boat they joined (fleet) */
  countKey: string;
  boatName?: string | null;
};

const ACTIVE = ["active", "trialing", "past_due", "team-test"]; // team-test: team devices only (api/plan/test)

/** The plan that applies to this person this month. A fisherman who joined a boat uses the boat's plan. */
export async function planFor(sql: Sql, key: string): Promise<PlanState> {
  await ensureBilling(sql);
  const month = monthUAE();
  // a member of a boat whose company owner pays for the Boat plan: the boat's photos
  const fleet = (await sql`
    SELECT b.id AS boat_id, b.name AS boat_name, p.tier, p.status
    FROM fleet_members m JOIN fleet_boats b ON b.id = m.boat_id
    JOIN fleet_companies c ON c.id = b.company_id
    LEFT JOIN app_plans p ON p.user_key = c.owner_key
    WHERE m.user_key = ${key} LIMIT 1`.catch(() => [])) as {
    boat_id: string;
    boat_name: string;
    tier: string | null;
    status: string | null;
  }[];
  const own = (await sql`SELECT tier, boats, status FROM app_plans WHERE user_key = ${key}`) as {
    tier: string;
    boats: number;
    status: string;
  }[];
  let t: TierId = "free";
  let boats = 1;
  let countKey = key;
  let boatName: string | null = null;
  if (own[0] && ACTIVE.includes(own[0].status)) {
    t = tier(own[0].tier).id;
    boats = own[0].boats;
  } else if (fleet[0] && fleet[0].tier === "boat" && ACTIVE.includes(fleet[0].status ?? "")) {
    t = "boat";
    boats = 1; // one boat's photos
    countKey = `boat:${fleet[0].boat_id}`;
    boatName = fleet[0].boat_name;
  }
  const allowance = photosFor(t, boats);
  // a company owner's photos are their own plus every one of their boats' photos
  const keys = [countKey];
  if (t === "boat" && countKey === key) {
    const boatsOf = (await sql`
      SELECT b.id FROM fleet_boats b JOIN fleet_companies c ON c.id = b.company_id WHERE c.owner_key = ${key}`.catch(
      () => [],
    )) as { id: string }[];
    for (const b of boatsOf) keys.push(`boat:${b.id}`);
  }
  const used =
    ((await sql`SELECT count(*)::int AS n FROM app_usage WHERE user_key = ANY(${keys}) AND month = ${month}`) as {
      n: number;
    }[])[0]?.n ?? 0;
  return { tier: t, boats, allowance, used, left: Math.max(0, allowance - used), month, countKey, boatName };
}

/** For the team's measuring scripts only: a header made from the admin password skips the count. */
export function isTestRun(req: Request) {
  const pw = process.env.ADMIN_PASSWORD;
  const h = req.headers.get("x-cc-test");
  if (!pw || !h) return false;
  const want = createHash("sha256").update(`cc-test:${pw}`).digest("hex");
  return h.length === want.length && timingSafeEqual(Buffer.from(h), Buffer.from(want));
}

/** Before a photo goes to the AI: is there a photo left, and does the plan allow whole-catch photos? */
export async function gate(sql: Sql | null, req: Request, ids: Ids, kind: "single" | "batch") {
  if (!PLANS_ON || !sql || isTestRun(req)) return { ok: true as const, plan: null };
  const key = userKey(ids);
  if (!key) return { ok: false as const, reason: "allowance" as const, plan: null };
  const plan = await planFor(sql, key);
  if (kind === "batch" && !tier(plan.tier).batch) return { ok: false as const, reason: "tier" as const, plan };
  if (plan.left < usesFor(kind)) return { ok: false as const, reason: "allowance" as const, plan };
  return { ok: true as const, plan };
}

/** One photo used: a single-fish photo counts 1, a whole-catch photo counts 2 (one row each). */
export async function count(sql: Sql, plan: PlanState | null, ids: Ids, kind: string) {
  if (!plan) return;
  await sql`
    INSERT INTO app_usage (user_key, month, kind, internal)
    SELECT ${plan.countKey}, ${plan.month}, ${kind}, ${ids.internal} FROM generate_series(1, ${usesFor(kind)})`;
}

// --- Stripe (REST, test mode only)

export const stripeKey = () => {
  const k = process.env.STRIPE_SECRET_KEY ?? "";
  return k.startsWith("sk_test_") || k.startsWith("rk_test_") ? k : null; // never a live key
};

function form(obj: Record<string, unknown>, prefix = "", out: string[] = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") form(v as Record<string, unknown>, key, out);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out.join("&");
}

export async function stripe(path: string, method: "GET" | "POST" | "DELETE", params?: Record<string, unknown>) {
  const key = stripeKey();
  if (!key) throw new Error("stripe test key not set");
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/x-www-form-urlencoded" },
    body: method === "GET" ? undefined : form(params ?? {}),
    signal: AbortSignal.timeout(15_000),
  });
  const d = await res.json();
  if (!res.ok) throw new Error(`stripe ${res.status}: ${String(d?.error?.message ?? "").slice(0, 200)}`);
  return d;
}

/** Checks a Stripe webhook signature (header "t=…,v1=…") against the raw body. */
export function verifyWebhook(raw: string, header: string | null, secret: string) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = parts.t;
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
  const want = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return header
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .some((p) => {
      const v = p.slice(3);
      return v.length === want.length && timingSafeEqual(Buffer.from(v), Buffer.from(want));
    });
}

export async function setPlan(
  sql: Sql,
  p: { key: string; tier: TierId; boats: number; customer?: string | null; subscription?: string | null; status: string; periodEnd?: number | null },
) {
  await ensureBilling(sql);
  await sql`
    INSERT INTO app_plans (user_key, tier, boats, stripe_customer, stripe_subscription, status, period_end, updated_at)
    VALUES (${p.key}, ${p.tier}, ${p.boats}, ${p.customer ?? null}, ${p.subscription ?? null}, ${p.status},
            ${p.periodEnd ? new Date(p.periodEnd * 1000).toISOString() : null}, now())
    ON CONFLICT (user_key) DO UPDATE SET tier = EXCLUDED.tier, boats = EXCLUDED.boats,
      stripe_customer = COALESCE(EXCLUDED.stripe_customer, app_plans.stripe_customer),
      stripe_subscription = COALESCE(EXCLUDED.stripe_subscription, app_plans.stripe_subscription),
      status = EXCLUDED.status, period_end = EXCLUDED.period_end, updated_at = now()`;
}

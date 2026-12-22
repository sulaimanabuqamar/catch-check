"use client";

// Plans, counted in photos. Stripe test mode: the screen says no money moves.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TIERS, type TierId } from "@/lib/plans";
import { apiCall, idHeaders, setScreen, track } from "@/lib/track";
import { useLang } from "@/components/useLang";
import { usePlan } from "@/components/usePlan";

export default function PlansPage() {
  const { t } = useLang();
  const router = useRouter();
  const { plan, reload } = usePlan();
  const [boats, setBoats] = useState(1);
  const [busy, setBusy] = useState<TierId | "cancel" | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => setScreen("plans"), []);

  // back from Stripe's page: confirm the payment and switch the plan on
  useEffect(() => {
    const session = new URLSearchParams(window.location.search).get("session");
    if (!session) return;
    let live = true;
    apiCall("/api/stripe/confirm", {
      method: "POST",
      headers: { "content-type": "application/json", ...idHeaders() },
      body: JSON.stringify({ session }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        track("plan_paid", { ok: Boolean(d.ok) });
        setNote(d.ok ? "done" : "error");
        router.replace("/plans");
        reload();
      })
      .catch(() => live && setNote("error"));
    return () => {
      live = false;
    };
  }, [router, reload]);

  async function choose(id: TierId) {
    setBusy(id);
    track("plan_choose", { tier: id, boats: id === "boat" ? boats : 1 });
    try {
      const r = await apiCall("/api/stripe/checkout", {
        method: "POST",
        headers: { "content-type": "application/json", ...idHeaders() },
        body: JSON.stringify({ tier: id, boats }),
      });
      const d = await r.json();
      if (d.ok && d.url) window.location.assign(d.url);
      else setBusy(null);
    } catch {
      setBusy(null);
    }
  }

  async function cancel() {
    setBusy("cancel");
    track("plan_cancel", { tier: plan?.tier });
    await apiCall("/api/stripe/cancel", { method: "POST", headers: { "content-type": "application/json", ...idHeaders() } }).catch(
      () => {},
    );
    await reload();
    setBusy(null);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.plansTitle}</h1>

      {plan && (
        <div>
          <p className="text-lg">
            {t.plansCurrent}: <span className="font-bold">{t.tierName[plan.tier]}</span>
          </p>
          <p className="text-lg font-bold text-sea">{t.plansLeft(plan.left, plan.allowance)}</p>
          <p className="text-sm text-ink-soft">{t.plansUses2}</p>
          {plan.boatName && <p className="text-ink-soft">{t.plansViaBoat(plan.boatName)}</p>}
        </div>
      )}
      {note === "done" && <p className="font-bold text-keep">{t.plansDone}</p>}
      {note === null && new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).has("session") && (
        <p className="text-ink-soft">{t.plansConfirming}</p>
      )}

      <p className="font-medium text-limit">{plan && !plan.payments ? t.plansOff : t.plansTest}</p>

      <ul className="divide-y divide-line border-y border-line">
        {TIERS.map((x) => {
          const mine = plan?.tier === x.id;
          return (
            <li key={x.id} className="space-y-2 py-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xl font-bold">{t.tierName[x.id]}</p>
                <p className="text-lg">
                  AED {x.priceAed.toFixed(2)}
                  {x.priceAed > 0 && (
                    <span className="text-sm text-ink-soft"> {x.perBoat ? t.plansPerBoat : t.plansMonth}</span>
                  )}
                </p>
              </div>
              <p>
                {x.perBoat ? t.plansPhotosBoat(x.photos) : t.plansPhotos(x.photos)}. {x.batch ? t.plansBatch : t.plansSingle}
                {x.perBoat ? `. ${t.plansFleet}` : ""}.
              </p>
              {x.perBoat && !mine && (
                <div className="flex items-center gap-3" role="group" aria-label={t.plansBoats}>
                  <span className="text-ink-soft">{t.plansBoats}</span>
                  <button
                    onClick={() => setBoats((b) => Math.max(1, b - 1))}
                    className="h-10 w-10 rounded-xl border-2 border-line text-lg font-bold"
                    aria-label="-1"
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-lg font-bold">{boats}</span>
                  <button
                    onClick={() => setBoats((b) => Math.min(50, b + 1))}
                    className="h-10 w-10 rounded-xl border-2 border-line text-lg font-bold"
                    aria-label="+1"
                  >
                    +
                  </button>
                </div>
              )}
              {mine ? (
                <p className="font-bold text-sea">{t.plansCurrent}</p>
              ) : (
                x.priceAed > 0 && (
                  <button
                    disabled={busy !== null || !plan?.payments}
                    onClick={() => choose(x.id)}
                    className="h-12 w-full rounded-2xl bg-sea text-lg font-bold text-white disabled:opacity-50"
                  >
                    {t.plansChoose} {t.tierName[x.id]}
                    {x.perBoat ? `, ${t.plansBoatCount(boats)}` : ""}
                  </button>
                )
              )}
            </li>
          );
        })}
      </ul>

      {plan && plan.tier !== "free" && !plan.boatName && (
        <button
          disabled={busy !== null}
          onClick={cancel}
          className="h-12 w-full rounded-2xl border-2 border-release/40 font-medium text-release"
        >
          {t.plansCancel}
        </button>
      )}
    </div>
  );
}

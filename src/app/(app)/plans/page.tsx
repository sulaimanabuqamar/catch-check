"use client";

// Plans, counted in photos. Stripe test mode: the screen says no money moves.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TIERS, type TierId } from "@/lib/plans";
import { apiCall, idHeaders, setScreen, track } from "@/lib/track";
import { useLang } from "@/components/useLang";
import { usePlan } from "@/components/usePlan";
import { Alert, PillButton, PrimaryButton, Row, Screen, Section, Sheet, TextButton } from "@/components/ios";

export default function PlansPage() {
  const { t } = useLang();
  const router = useRouter();
  const { plan, reload } = usePlan();
  const [boats, setBoats] = useState(1);
  const [busy, setBusy] = useState<TierId | "cancel" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pick, setPick] = useState<TierId | null>(null); // the plan in the sheet
  const [ending, setEnding] = useState(false); // "End my plan?" alert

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

  const pickTier = TIERS.find((x) => x.id === pick) ?? null;
  return (
    <Screen title={t.plansTitle} large={false} back={{ href: "/settings", label: t.settings }}>
      {note === "done" && <p className="mt-3 text-footnote font-semibold text-keep">{t.plansDone}</p>}
      {note === null && new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).has("session") && (
        <p className="mt-3 text-footnote text-label2">{t.plansConfirming}</p>
      )}

      {plan && (
        <Section footer={plan.boatName ? t.plansViaBoat(plan.boatName) : t.uses2Note}>
          <Row detail={t.tierName[plan.tier]}>{t.plansCurrent}</Row>
          <Row>{t.plansLeft(plan.left, plan.allowance)}</Row>
        </Section>
      )}

      <Section header={t.plansTitle} footer={plan && !plan.payments ? t.plansOff : t.plansTest}>
        {TIERS.map((x) => {
          const mine = plan?.tier === x.id;
          const can = !mine && x.priceAed > 0 && Boolean(plan?.payments) && busy === null;
          return (
            <Row
              key={x.id}
              checked={mine}
              sub={`${x.perBoat ? t.plansPhotosBoat(x.photos) : t.plansPhotos(x.photos)}. ${x.batch ? t.plansBatch : t.plansSingle}${x.perBoat ? t.plansFleet : ""}.`}
              detail={
                <span className="block leading-tight">
                  <span className="block text-label">AED {x.priceAed.toFixed(2)}</span>
                  {x.priceAed > 0 && <span className="block text-footnote">{x.perBoat ? t.plansPerBoat : t.plansMonth}</span>}
                  {can && (
                    <span className="mt-2 block">
                      <PillButton label={`${t.plansChoose} ${t.tierName[x.id]}`} onClick={() => setPick(x.id)}>
                        {t.plansChoose}
                      </PillButton>
                    </span>
                  )}
                </span>
              }
            >
              <span className="font-semibold">{t.tierName[x.id]}</span>
            </Row>
          );
        })}
      </Section>

      {plan && plan.tier !== "free" && !plan.boatName && (
        <Section>
          <Row tone="destructive" onClick={busy === null ? () => setEnding(true) : undefined}>
            {t.plansCancel}
          </Row>
        </Section>
      )}

      <Sheet open={pickTier !== null} onClose={() => setPick(null)} title={pickTier ? t.tierName[pickTier.id] : ""} grouped>
        {pickTier && (
          <>
            <div className="pt-2 text-center">
              <p className="text-title1 font-bold">AED {pickTier.priceAed.toFixed(2)}</p>
              <p className="text-subhead text-label2">{pickTier.perBoat ? t.plansPerBoat : t.plansMonth}</p>
              <p className="mx-auto mt-3 max-w-[22rem] text-body">
                {pickTier.perBoat ? t.plansPhotosBoat(pickTier.photos) : t.plansPhotos(pickTier.photos)}. {pickTier.batch ? t.plansBatch : t.plansSingle}
                {pickTier.perBoat ? t.plansFleet : ""}.
              </p>
            </div>
            {pickTier.perBoat && (
              <Section>
                <Row
                  trailing={
                    <span className="flex items-center gap-1" role="group" aria-label={t.plansBoats}>
                      <button type="button" onClick={() => setBoats((b) => Math.max(1, b - 1))} aria-label="-1" className="flex h-11 w-11 items-center justify-center rounded-full bg-fill text-title3 text-accent">
                        −
                      </button>
                      <span className="w-8 text-center text-body font-semibold tabular-nums">{boats}</span>
                      <button type="button" onClick={() => setBoats((b) => Math.min(50, b + 1))} aria-label="+1" className="flex h-11 w-11 items-center justify-center rounded-full bg-fill text-title3 text-accent">
                        +
                      </button>
                    </span>
                  }
                >
                  {t.plansBoats}
                </Row>
              </Section>
            )}
            <div className="mt-6">
              <PrimaryButton disabled={busy !== null} onClick={() => choose(pickTier.id)}>
                {t.plansChoose} {t.tierName[pickTier.id]}
                {pickTier.perBoat ? `, ${t.plansBoatCount(boats)}` : ""}
              </PrimaryButton>
              <TextButton className="mt-1 w-full" onClick={() => setPick(null)}>
                {t.notNow}
              </TextButton>
            </div>
            <p className="pt-2 text-center text-footnote text-label2">{t.plansTest}</p>
          </>
        )}
      </Sheet>

      <Alert
        open={ending}
        title={t.plansCancel}
        actions={[
          { label: t.cancel, onPress: () => setEnding(false), style: "cancel" },
          {
            label: t.plansCancel,
            style: "destructive",
            onPress: () => {
              setEnding(false);
              cancel();
            },
          },
        ]}
      />
    </Screen>
  );
}

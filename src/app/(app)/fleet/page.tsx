"use client";

// Fleet page for a company owner on the Boat plan: boats with their invite codes, then the catch per
// boat and per day. Each day is one line; the details open when tapped.
import { useCallback, useEffect, useState } from "react";
import { findSpecies } from "@/data/species";
import { apiCall, deviceId, getUid, idHeaders, setScreen, track } from "@/lib/track";
import { useLang } from "@/components/useLang";
import { Field, PillButton, PrimaryButton, Row, Screen, Section, Sheet, TextButton } from "@/components/ios";

type Boat = { id: string; name: string; code: string; members: number };
type Day = {
  day: string;
  boatId: string;
  boat: string;
  photos: number;
  fish: number;
  species: Record<string, number>;
  undersized: { species: string | null; lengthCm: number | null; action: string | null }[];
  protectedFish: { species: string | null; action: string | null }[];
  byHand: number;
  limits: { species: string; n: number; limit: number }[];
  limitVerdicts: number;
};
type Data = {
  company: { id: string; name: string } | null;
  boats: Boat[];
  plan: { tier: string; boats: number; left: number; allowance: number };
};

export default function FleetPage() {
  const { t, name, lang } = useLang();
  const [data, setData] = useState<Data | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [company, setCompany] = useState("");
  const [boat, setBoat] = useState("");
  const [busy, setBusy] = useState(false);
  const [openDay, setOpenDay] = useState<string | null>(null); // the day shown in the sheet

  const load = useCallback(async () => {
    const [c, r] = await Promise.all([
      apiCall("/api/fleet/company", { headers: idHeaders() }).then((x) => x.json()),
      apiCall("/api/fleet/report", { headers: idHeaders() }).then((x) => x.json()),
    ]).catch(() => [null, null]);
    if (c?.ok) setData(c);
    if (r?.ok) setDays(r.days);
  }, []);

  useEffect(() => {
    setScreen("fleet");
    let live = true;
    Promise.all([
      apiCall("/api/fleet/company", { headers: idHeaders() }).then((x) => x.json()),
      apiCall("/api/fleet/report", { headers: idHeaders() }).then((x) => x.json()),
    ])
      .then(([c, r]) => {
        if (!live) return;
        if (c?.ok) setData(c);
        if (r?.ok) setDays(r.days);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  async function post(url: string, body: unknown) {
    setBusy(true);
    await apiCall(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...idHeaders() },
      body: JSON.stringify(body),
    }).catch(() => null);
    await load();
    setBusy(false);
  }

  const fishName = (id: string | null) => {
    const s = id ? findSpecies(id) : null;
    return s ? name(s) : "?";
  };
  const action = (a: string | null) => (a === "kept" ? t.fleetKept : a === "released" ? t.fleetReleased : t.fleetNoAction);
  const dayLabel = (d: string) =>
    new Date(`${d}T12:00:00+04:00`).toLocaleDateString(lang === "ar" ? "ar-AE" : "en-GB", { weekday: "short", day: "numeric", month: "short" });

  const back = { href: "/settings", label: t.settings };
  if (!data)
    return (
      <Screen title={t.fleetTitle} large={false} back={back}>
        <span />
      </Screen>
    );

  if (data.plan.tier !== "boat")
    return (
      <Screen title={t.fleetTitle} large={false} back={back}>
        <Section footer={t.fleetNeedsBoat}>
          <Row href="/plans" chevron tone="accent">
            {t.plansSeePlans}
          </Row>
        </Section>
      </Screen>
    );

  if (!data.company)
    return (
      <Screen title={t.fleetTitle} large={false} back={back}>
        <div className="pt-4">
          <Field label={t.fleetCreate} value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
        <div className="mt-8">
          <PrimaryButton
            disabled={busy || company.trim().length < 2}
            onClick={() => {
              track("fleet_create");
              post("/api/fleet/company", { name: company });
            }}
          >
            {t.fleetCreateButton}
          </PrimaryButton>
        </div>
      </Screen>
    );

  const free = data.plan.boats - data.boats.length;
  const exportUrl = `/api/fleet/export?uid=${encodeURIComponent(getUid() ?? "")}&did=${encodeURIComponent(deviceId())}`;
  const day = days.find((d) => `${d.day}${d.boatId}` === openDay) ?? null;
  const dayUnder = day ? day.undersized.length + day.protectedFish.length : 0;

  return (
    <Screen title={data.company.name} large={false} back={back}>
      <Section footer={t.plansLeft(data.plan.left, data.plan.allowance)}>
        <Row detail={t.plansBoatCount(data.plan.boats)}>{t.tierName.boat}</Row>
      </Section>

      <Section header={t.fleetBoats} footer={data.boats.length > 0 ? t.fleetCodeHow : undefined}>
        {data.boats.map((b) => (
          <Row
            key={b.id}
            sub={t.fleetMembers(b.members)}
            trailing={
              <span className="text-end">
                <span className="block text-caption text-label2">{t.fleetCode}</span>
                <span className="block text-body font-semibold tracking-[0.18em]" dir="ltr">
                  {b.code}
                </span>
              </span>
            }
          >
            <span className="font-semibold">{b.name}</span>
          </Row>
        ))}
        {free > 0 && (
          <div className="type-line relative flex min-h-[50px] items-center gap-2">
            <input
              value={boat}
              onChange={(e) => setBoat(e.target.value)}
              placeholder={t.fleetBoatName}
              aria-label={t.fleetBoatName}
              className="h-11 min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-label3"
            />
            <TextButton
              disabled={busy || !boat.trim()}
              className="font-semibold"
              onClick={() => {
                track("fleet_add_boat");
                post("/api/fleet/boat", { name: boat }).then(() => setBoat(""));
              }}
            >
              {t.fleetAddBoat}
            </TextButton>
          </div>
        )}
      </Section>
      {free > 0 && <p className="pt-2 text-footnote text-label2">{t.fleetBoatsLeft(free)}</p>}

      <Section header={t.fleetDays} footer={days.length === 0 ? t.fleetNone : undefined}>
        {days.map((d) => {
          const under = d.undersized.length + d.protectedFish.length;
          return (
            <Row
              key={`${d.day}${d.boatId}`}
              sub={
                <>
                  {t.fleetSummary(d.photos, d.fish)}
                  {under > 0 && <span className="block font-semibold text-release">{t.fleetUnder(under)}</span>}
                  {d.limits.length > 0 && <span className="block font-semibold text-limit">{t.fleetOver(d.limits.length)}</span>}
                </>
              }
              detail={
                <span className="block">
                  <span className="block">{dayLabel(d.day)}</span>
                  <span className="mt-1.5 block">
                    <PillButton
                      label={`${t.details}: ${d.boat}, ${dayLabel(d.day)}`}
                      onClick={() => {
                        setOpenDay(`${d.day}${d.boatId}`);
                        track("fleet_day_open");
                      }}
                    >
                      {t.details}
                    </PillButton>
                  </span>
                </span>
              }
            >
              <span className="font-semibold">{d.boat}</span>
            </Row>
          );
        })}
        <Row href={exportUrl} external tone="accent" onClick={() => track("fleet_export")}>
          {t.fleetExport}
        </Row>
      </Section>

      <Sheet open={day !== null} onClose={() => setOpenDay(null)} title={day ? `${day.boat}, ${dayLabel(day.day)}` : ""} done={t.done} grouped>
        {day && (
          <>
            <Section header={t.fleetSpecies}>
              {Object.entries(day.species)
                .sort((a, b) => b[1] - a[1])
                .map(([id, n]) => (
                  <Row key={id} detail={n}>
                    {fishName(id)}
                  </Row>
                ))}
            </Section>
            {dayUnder > 0 && (
              <Section header={<span className="text-release">{t.fleetUndersized}</span>}>
                {day.undersized.map((u, i) => (
                  <Row key={`u${i}`} detail={action(u.action)}>
                    {fishName(u.species)}
                    {u.lengthCm !== null && `, ${u.lengthCm} ${t.cm}`}
                  </Row>
                ))}
                {day.protectedFish.map((u, i) => (
                  <Row key={`p${i}`} detail={action(u.action)}>
                    {fishName(u.species)} ({t.reasonProtected})
                  </Row>
                ))}
              </Section>
            )}
            {(day.byHand > 0 || day.limits.length > 0 || day.limitVerdicts > 0) && (
              <div className="space-y-1 pt-4 text-footnote">
                {day.byHand > 0 && <p className="text-limit">{t.fleetByHand(day.byHand)}</p>}
                {day.limits.map((l) => (
                  <p key={l.species} className="font-semibold text-limit">
                    {t.fleetLimit(fishName(l.species), l.n, l.limit)}
                  </p>
                ))}
                {day.limitVerdicts > 0 && <p className="text-limit">{t.fleetLimitVerdicts(day.limitVerdicts)}</p>}
              </div>
            )}
          </>
        )}
      </Sheet>
    </Screen>
  );
}

"use client";

// Fleet page for a company owner on the Boat plan: boats with their invite codes, then the catch per
// boat and per day. Each day is one line; the details open when tapped.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { findSpecies } from "@/data/species";
import { apiCall, deviceId, getUid, idHeaders, setScreen, track } from "@/lib/track";
import { useLang } from "@/components/useLang";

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

  if (!data) return <h1 className="text-2xl font-bold">{t.fleetTitle}</h1>;

  if (data.plan.tier !== "boat")
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">{t.fleetTitle}</h1>
        <p className="text-lg">{t.fleetNeedsBoat}</p>
        <Link href="/plans" className="flex h-14 items-center justify-center rounded-2xl bg-sea text-lg font-bold text-white">
          {t.plansSeePlans}
        </Link>
      </div>
    );

  if (!data.company)
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">{t.fleetTitle}</h1>
        <label className="block space-y-2">
          <span className="font-medium">{t.fleetCreate}</span>
          <input
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-lg"
          />
        </label>
        <button
          disabled={busy || company.trim().length < 2}
          onClick={() => {
            track("fleet_create");
            post("/api/fleet/company", { name: company });
          }}
          className="h-14 w-full rounded-2xl bg-sea text-lg font-bold text-white disabled:opacity-50"
        >
          {t.fleetCreateButton}
        </button>
      </div>
    );

  const free = data.plan.boats - data.boats.length;
  const exportUrl = `/api/fleet/export?uid=${encodeURIComponent(getUid() ?? "")}&did=${encodeURIComponent(deviceId())}`;

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-2xl font-bold">{data.company.name}</h1>
        <p className="text-ink-soft">
          {t.tierName.boat}, {t.plansBoatCount(data.plan.boats)}. {t.plansLeft(data.plan.left, data.plan.allowance)} ({t.plansUses2})
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t.fleetBoats}</h2>
        <ul className="divide-y divide-line border-y border-line">
          {data.boats.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-bold">{b.name}</p>
                <p className="text-sm text-ink-soft">{t.fleetMembers(b.members)}</p>
              </div>
              <p className="text-end">
                <span className="block text-sm text-ink-soft">{t.fleetCode}</span>
                <span className="font-mono text-xl font-bold tracking-widest" dir="ltr">
                  {b.code}
                </span>
              </p>
            </li>
          ))}
        </ul>
        {data.boats.length > 0 && <p className="text-sm text-ink-soft">{t.fleetCodeHow}</p>}
        {free > 0 && (
          <div className="flex gap-2">
            <input
              value={boat}
              onChange={(e) => setBoat(e.target.value)}
              placeholder={t.fleetBoatName}
              aria-label={t.fleetBoatName}
              className="h-12 min-w-0 flex-1 rounded-2xl border-2 border-line bg-white px-4"
            />
            <button
              disabled={busy || !boat.trim()}
              onClick={() => {
                track("fleet_add_boat");
                post("/api/fleet/boat", { name: boat }).then(() => setBoat(""));
              }}
              className="h-12 rounded-2xl bg-sea px-4 font-bold text-white disabled:opacity-50"
            >
              {t.fleetAddBoat}
            </button>
          </div>
        )}
        {free > 0 && <p className="text-sm text-ink-soft">{t.fleetBoatsLeft(free)}</p>}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t.fleetDays}</h2>
        {days.length === 0 ? (
          <p className="text-ink-soft">{t.fleetNone}</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {days.map((d) => {
              const under = d.undersized.length + d.protectedFish.length;
              return (
                <li key={`${d.day}${d.boatId}`}>
                  <details className="group py-3" onToggle={(e) => e.currentTarget.open && track("fleet_day_open")}>
                    <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3">
                      <span>
                        <span className="font-bold">{d.boat}</span>
                        <span className="text-ink-soft"> {dayLabel(d.day)}</span>
                      </span>
                      <span className="text-end text-sm">
                        {t.fleetSummary(d.photos, d.fish)}
                        {under > 0 && <span className="block font-bold text-release">{t.fleetUnder(under)}</span>}
                        {d.limits.length > 0 && <span className="block font-bold text-limit">{t.fleetOver(d.limits.length)}</span>}
                      </span>
                    </summary>
                    <div className="mt-3 space-y-3 rounded-2xl bg-white p-4 text-sm">
                      <div>
                        <p className="font-bold">{t.fleetSpecies}</p>
                        <p>
                          {Object.entries(d.species)
                            .sort((a, b) => b[1] - a[1])
                            .map(([id, n]) => `${fishName(id)} ${n}`)
                            .join(", ")}
                        </p>
                      </div>
                      {under > 0 && (
                        <div>
                          <p className="font-bold text-release">{t.fleetUndersized}</p>
                          <ul>
                            {d.undersized.map((u, i) => (
                              <li key={`u${i}`}>
                                {fishName(u.species)}
                                {u.lengthCm !== null && `, ${u.lengthCm} ${t.cm}`}: {action(u.action)}
                              </li>
                            ))}
                            {d.protectedFish.map((u, i) => (
                              <li key={`p${i}`}>
                                {fishName(u.species)} ({t.reasonProtected}): {action(u.action)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {d.byHand > 0 && <p className="text-limit">{t.fleetByHand(d.byHand)}</p>}
                      {d.limits.map((l) => (
                        <p key={l.species} className="font-bold text-limit">
                          {t.fleetLimit(fishName(l.species), l.n, l.limit)}
                        </p>
                      ))}
                      {d.limitVerdicts > 0 && <p className="text-limit">{t.fleetLimitVerdicts(d.limitVerdicts)}</p>}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        <a
          href={exportUrl}
          onClick={() => track("fleet_export")}
          className="flex h-12 items-center justify-center rounded-2xl border-2 border-sea font-bold text-sea"
        >
          {t.fleetExport}
        </a>
      </section>
    </div>
  );
}

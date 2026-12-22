"use client";

// Batch check: one photo of a whole catch with a ruler. Every fish gets a box on the photo; fish under
// their minimum say "Check this one", fish within 10% of it say "Measure by hand", and species over the
// daily limit in this photo are listed. The full verdict for one fish stays on the Check screen.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { findSpecies, type Species } from "@/data/species";
import { getPhoto, isUpload } from "@/lib/store";
import { setScreen, track } from "@/lib/track";
import { batchCheck, type BatchFish } from "@/lib/batch";
import type { EstimateFail } from "@/lib/estimate";
import { todayUAE } from "@/lib/verdict";
import { useLang } from "@/components/useLang";
import CameraInput from "@/components/CameraInput";
import { CameraIcon } from "@/components/icons";
import { usePlan } from "@/components/usePlan";
import { shareFish, useFleetMe } from "@/components/useFleetMe";
import LocationAsk from "@/components/LocationAsk";
import { shareToMap } from "@/lib/location";
import { tier } from "@/lib/plans";

type Flag = "check" | "hand" | "ok";
type Row = { n: number; f: BatchFish; s: Species | null; flag: Flag; why: string };

const COLOR: Record<Flag, string> = {
  check: "border-release",
  hand: "border-limit",
  ok: "border-white/80",
};
const TAG_BG: Record<Flag, string> = { check: "bg-release", hand: "bg-limit", ok: "bg-ink/70" };

export default function BatchPage() {
  const { t, name } = useLang();
  const { plan } = usePlan();
  const fleetBoat = useFleetMe(); // on a fleet boat: every fish is shared with the owner
  const [batchId, setBatchId] = useState<string | null>(null);
  const [actions, setActions] = useState<Record<number, "kept" | "released">>({});
  const [mapped, setMapped] = useState(false); // this photo was added to the catch map
  const photo = getPhoto();
  const [step, setStep] = useState<"start" | "measuring" | "result">(photo ? "measuring" : "start");
  const [fish, setFish] = useState<BatchFish[]>([]);
  const [rulerOk, setRulerOk] = useState(true);
  const [failed, setFailed] = useState<EstimateFail | null>(null);
  const [slow, setSlow] = useState(false);
  const [boat, setBoat] = useState(false);
  const [lastPhoto, setLastPhoto] = useState(photo);
  if (photo !== lastPhoto) {
    setLastPhoto(photo);
    setStep(photo ? "measuring" : "start");
    setFailed(null);
    setSlow(false);
    setBatchId(null);
    setActions({});
    setMapped(false);
  }

  useEffect(() => setScreen(`batch:${step}`), [step]);

  useEffect(() => {
    if (!photo || step !== "measuring") return;
    let live = true;
    const slowTimer = setTimeout(() => live && setSlow(true), 10000);
    batchCheck(photo, isUpload()).then((r) => {
      clearTimeout(slowTimer);
      if (!live) return;
      if ("fail" in r) {
        setFailed(r.fail);
        setFish([]);
      } else {
        setFish(r.fish);
        setRulerOk(r.rulerVisible && r.rulerOk);
      }
      setStep("result");
    });
    return () => {
      live = false;
      clearTimeout(slowTimer);
    };
  }, [photo, step]);

  const date = todayUAE();
  // One species' flag for a length. Protected beats everything; then under 90% of the minimum, then
  // within 10% of it (or no sure length), then fine.
  const judge = (s: Species | null, f: BatchFish): { flag: Flag; why: string } => {
    if (!s) return { flag: "hand", why: t.batchUnknown };
    if (s.protected?.some((p) => (!p.from || date >= p.from) && (!p.to || date <= p.to)))
      return { flag: "check", why: t.reasonProtected };
    if (s.minCm === null) return { flag: "ok", why: t.reasonNoRule };
    if (f.lengthCm === null || f.unsure) return { flag: "hand", why: t.batchClose(s.minCm) };
    if (f.lengthCm < s.minCm * 0.9) return { flag: "check", why: t.batchUnder(s.minCm) };
    if (f.lengthCm <= s.minCm * 1.1) return { flag: "hand", why: t.batchClose(s.minCm) };
    return { flag: "ok", why: t.reasonOk };
  };
  const RANK: Record<Flag, number> = { ok: 0, hand: 1, check: 2 };

  const rows: Row[] = useMemo(
    () =>
      fish.map((f, i) => {
        const s = f.speciesId ? (findSpecies(f.speciesId) ?? null) : null;
        let { flag, why } = judge(s, f);
        // Look-alike emperors and breams have different minimums. Unless the AI is sure of the species,
        // the strictest rule among its other guesses decides the flag, so a wrong name cannot make a
        // small fish look fine.
        if (f.confidence !== "high")
          for (const id of f.candidates) {
            const c = findSpecies(id);
            if (!c) continue;
            const j = judge(c, f);
            if (RANK[j.flag] > RANK[flag]) {
              flag = j.flag;
              why = `${j.why} ${t.batchIfItIs(name(c))}`;
            }
          }
        return { n: i + 1, f, s, flag, why };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fish, date, t],
  );

  const over = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of rows) if (r.s) count.set(r.s.id, (count.get(r.s.id) ?? 0) + 1);
    return [...count.entries()]
      .map(([id, n]) => ({ s: findSpecies(id)!, n }))
      .filter(({ s, n }) => {
        const lim = boat ? s.perBoat : s.perPerson;
        return lim !== null && n > lim;
      });
  }, [rows, boat]);

  useEffect(() => {
    if (step !== "result" || failed) return;
    track("batch_flags", {
      fish: rows.length,
      check: rows.filter((r) => r.flag === "check").length,
      hand: rows.filter((r) => r.flag === "hand").length,
      overLimit: over.map((o) => o.s.id),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, failed, rows.length]);

  // catch map (only if location sharing is on): every fish, and which were flagged too small
  const mapFish = () =>
    rows.map((r) => ({
      species: r.s?.id ?? null,
      flagged: Boolean(r.s?.minCm && r.f.lengthCm !== null && !r.f.unsure && r.f.lengthCm < r.s.minCm * 0.9),
    }));
  useEffect(() => {
    if (step !== "result" || failed || rows.length === 0 || mapped) return;
    shareToMap("batch", mapFish());
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMapped(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, failed, rows, mapped]);

  // on a fleet boat: share every fish in this photo with the owner, once
  useEffect(() => {
    if (step !== "result" || failed || !fleetBoat || rows.length === 0 || batchId) return;
    const id = crypto.randomUUID();
    shareFish(
      rows.map((r) => ({ id: `${id}-${r.n}`, kind: "batch", batchId: id, species: r.s?.id ?? null, lengthCm: r.f.lengthCm, result: r.flag })),
    );
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBatchId(id);
  }, [step, failed, fleetBoat, rows, batchId]);

  // ---------- no photo yet
  if (step === "start" || !photo) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t.batchTitle}</h1>
        <p className="text-lg text-ink-soft">{t.batchHow}</p>
        {plan && (
          <p className="font-medium">
            {t.plansLeft(plan.left, plan.allowance)} <span className="font-normal text-ink-soft">({t.plansUses2})</span>
          </p>
        )}
        {plan && !tier(plan.tier).batch ? (
          <div className="space-y-3">
            <p className="text-lg font-bold text-limit">{t.aiFail.tier}</p>
            <Link href="/plans" className="flex h-16 items-center justify-center rounded-2xl bg-sea text-lg font-medium text-white">
              {t.plansSeePlans}
            </Link>
          </div>
        ) : (
        <CameraInput
          to="/batch"
          ariaLabel={t.batchTake}
          className="flex h-16 items-center justify-center gap-3 rounded-2xl bg-sea text-lg font-medium text-white"
        >
          <CameraIcon />
          {t.batchTake}
        </CameraInput>
        )}
        {(!plan || tier(plan.tier).batch) && (
          <CameraInput
            to="/batch"
            library
            ariaLabel={t.batchChoose}
            className="flex h-14 items-center justify-center rounded-2xl border-2 border-sea bg-white text-lg font-medium text-sea"
          >
            {t.batchChoose}
          </CameraInput>
        )}
      </div>
    );
  }

  // ---------- measuring
  if (step === "measuring") {
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-3xl bg-ink">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" className="w-full opacity-80" />
          <div className="absolute inset-x-0 bottom-0 h-2 overflow-hidden bg-ink/40">
            <div className="h-full w-1/3 animate-[scan_1.2s_ease-in-out_infinite] bg-sand" />
          </div>
        </div>
        <p className="text-center text-xl font-bold" aria-live="polite">{t.batchMeasuring}</p>
        {slow && <p className="text-center text-lg text-limit" aria-live="polite">{t.measuringSlow}</p>}
      </div>
    );
  }

  // ---------- result
  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-3xl bg-ink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" className="block w-full" />
        {rows.map((r) => (
          <div
            key={r.n}
            className={`absolute rounded-lg border-[3px] ${COLOR[r.flag]}`}
            style={{
              left: `${r.f.box.x0 * 100}%`,
              top: `${r.f.box.y0 * 100}%`,
              width: `${(r.f.box.x1 - r.f.box.x0) * 100}%`,
              height: `${(r.f.box.y1 - r.f.box.y0) * 100}%`,
            }}
          >
            <span
              className={`absolute left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-bold text-white ${TAG_BG[r.flag]} ${
                r.f.box.y0 < 0.07 ? "top-0" : "-top-1 -translate-y-full"
              }`}
            >
              {r.n}
              {r.flag === "check" ? ` ${t.batchCheckThis}` : r.flag === "hand" ? ` ${t.batchByHand}` : ""}
            </span>
          </div>
        ))}
      </div>

      {failed ? (
        <div role="alert" className="space-y-3">
          <p className="text-lg font-bold text-limit">{t.aiFail[failed]}</p>
          {(failed === "allowance" || failed === "tier") && (
            <Link href="/plans" className="flex h-14 w-full items-center justify-center rounded-2xl bg-sea text-lg font-bold text-white">
              {t.plansSeePlans}
            </Link>
          )}
          <button
            hidden={failed === "allowance" || failed === "tier"}
            onClick={() => {
              setFailed(null);
              setSlow(false);
              setStep("measuring");
            }} className="h-14 w-full rounded-2xl bg-sea text-lg font-bold text-white">
            {t.tryAgain}
          </button>
        </div>
      ) : (
        <>
          <p className="text-lg font-bold">{t.batchFound(rows.length)}</p>
          {rows.length > 0 && <LocationAsk onYes={() => shareToMap("batch", mapFish())} />}
          {!rulerOk && rows.length > 0 && <p className="font-bold text-limit">{t.batchNoRuler}</p>}

          {over.length > 0 && (
            <div className="space-y-1">
              {over.map(({ s, n }) => (
                <p key={s.id} className="font-bold text-release">
                  {t.batchOver(name(s), n, (boat ? s.perBoat : s.perPerson) ?? 0, boat)}
                </p>
              ))}
            </div>
          )}

          <div className="flex gap-2 text-sm" role="group" aria-label={t.batchLimitFor}>
            <span className="self-center text-ink-soft">{t.batchLimitFor}</span>
            {[false, true].map((b) => (
              <button
                key={String(b)}
                onClick={() => setBoat(b)}
                className={`rounded-lg border-2 px-3 py-1 font-bold ${boat === b ? "border-sea bg-sea text-white" : "border-line text-ink"}`}
              >
                {b ? t.batchBoat : t.batchAngler}
              </button>
            ))}
          </div>

          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.n} className="flex items-start gap-3 py-3">
                <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${TAG_BG[r.flag]}`}>
                  {r.n}
                </span>
                <div className="flex-1">
                  <p className="font-bold">
                    {r.s ? name(r.s) : t.batchUnknownName}
                    {!r.s && r.f.candidates.length > 0 && (
                      <span className="font-normal text-ink-soft">
                        {" "}
                        {t.batchMaybe(
                          r.f.candidates
                            .map((id) => findSpecies(id))
                            .filter((c): c is Species => Boolean(c))
                            .map((c) => name(c))
                            .join(", "),
                        )}
                      </span>
                    )}
                    {r.f.lengthCm !== null && <span className="font-normal text-ink-soft">, {r.f.lengthCm} {t.cm}</span>}
                  </p>
                  <p className={r.flag === "check" ? "font-bold text-release" : r.flag === "hand" ? "font-bold text-limit" : "text-ink-soft"}>
                    {r.flag === "check" ? `${t.batchCheckThis}: ` : r.flag === "hand" ? `${t.batchByHand}: ` : ""}
                    {r.why}
                  </p>
                  {fleetBoat && batchId && r.flag !== "ok" && (
                    <div className="mt-2 flex gap-2" role="group" aria-label={t.whatDid}>
                      {(["released", "kept"] as const).map((a) => (
                        <button
                          key={a}
                          onClick={() => {
                            setActions((x) => ({ ...x, [r.n]: a }));
                            shareFish([{ id: `${batchId}-${r.n}`, kind: "action", action: a }]);
                            track("fleet_action", { batch: true, flag: r.flag, action: a });
                          }}
                          className={`rounded-lg border-2 px-3 py-1 text-sm font-bold ${actions[r.n] === a ? "border-sea bg-sea text-white" : "border-line"}`}
                        >
                          {a === "released" ? t.didRelease : t.didKeep}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="flex flex-col gap-3">
        <CameraInput
          to="/batch"
          ariaLabel={t.batchAgain}
          className="flex h-14 items-center justify-center gap-3 rounded-2xl border-2 border-sea bg-white text-lg font-bold text-sea"
        >
          {t.batchAgain}
        </CameraInput>
        <Link href="/" className="text-center font-medium text-sea underline">
          {t.home}
        </Link>
      </div>
    </div>
  );
}

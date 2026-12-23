"use client";

// Batch check: one photo of a whole catch with a ruler. Every fish gets a box on the photo; fish under
// their minimum say "Check this one", fish within 10% of it say "Measure by hand" ("Measure it" when there
// was nothing to measure against and the guess is just over the minimum), and species over the
// daily limit in this photo are listed. The full verdict for one fish stays on the Check screen.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { findSpecies, type Species } from "@/data/species";
import { getPhoto, isUpload } from "@/lib/store";
import { setScreen, track } from "@/lib/track";
import { batchCheck, type BatchFish } from "@/lib/batch";
import type { EstimateFail } from "@/lib/estimate";
import { digits } from "@/lib/search";
import { todayUAE, tooClose } from "@/lib/verdict";
import { useLang } from "@/components/useLang";
import CameraInput from "@/components/CameraInput";
import { CameraIcon } from "@/components/icons";
import { usePlan } from "@/components/usePlan";
import { shareFish, useFleetMe } from "@/components/useFleetMe";
import LocationAsk from "@/components/LocationAsk";
import { shareToMap } from "@/lib/location";
import { tier } from "@/lib/plans";
import { borderedClass, primaryClass, PrimaryButton, Screen, Section, Segmented, Sheet, textButtonClass, TextButton } from "@/components/ios";
import PlanSheet from "@/components/PlanSheet";
import { useRouter } from "next/navigation";

type Flag = "check" | "hand" | "ok";
// measure: the length is only a guess, just over the minimum ("Measure it", with a button to type it)
type Row = { n: number; f: BatchFish; s: Species | null; flag: Flag; why: string; measure?: boolean };

const COLOR: Record<Flag, string> = {
  check: "border-release-fill",
  hand: "border-limit-fill",
  ok: "border-white/80",
};
const TAG_BG: Record<Flag, string> = { check: "bg-release-fill", hand: "bg-limit-fill", ok: "bg-black/65" };

export default function BatchPage() {
  const { t, name } = useLang();
  const { plan } = usePlan();
  const router = useRouter();
  const [sheetClosed, setSheetClosed] = useState(false);
  const fleetBoat = useFleetMe(); // on a fleet boat: every fish is shared with the owner
  const [batchId, setBatchId] = useState<string | null>(null);
  const [actions, setActions] = useState<Record<number, "kept" | "released">>({});
  const [mapped, setMapped] = useState(false); // this photo was added to the catch map
  const photo = getPhoto();
  const [step, setStep] = useState<"start" | "measuring" | "result">(photo ? "measuring" : "start");
  const [fish, setFish] = useState<BatchFish[]>([]);
  const [rulerOk, setRulerOk] = useState(true);
  const [rulerSeen, setRulerSeen] = useState(true); // there is something in the photo to measure against
  const [typed, setTyped] = useState<Record<number, number>>({}); // lengths the angler measured, by fish number
  const [typing, setTyping] = useState<number | null>(null); // the fish whose length is being typed
  const [entry, setEntry] = useState("");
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
    setTyped({});
    setTyping(null);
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
        setRulerSeen(r.rulerVisible);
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
  // A length the angler typed is judged exactly at the minimum.
  const judge = (s: Species | null, f: BatchFish, own?: number): { flag: Flag; why: string; measure?: boolean } => {
    if (!s) return { flag: "hand", why: t.batchUnknown };
    if (s.protected?.some((p) => (!p.from || date >= p.from) && (!p.to || date <= p.to)))
      return { flag: "check", why: t.reasonProtected };
    if (s.minCm === null) return { flag: "ok", why: t.reasonNoRule };
    if (own !== undefined) return own < s.minCm ? { flag: "check", why: t.batchUnder(s.minCm) } : { flag: "ok", why: t.reasonOk };
    if (!rulerSeen && f.method === "estimate" && tooClose(s, f.lengthCm)) return { flag: "hand", why: t.tooClose, measure: true };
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
        const own = typed[i + 1];
        let { flag, why, measure } = judge(s, f, own);
        // Look-alike emperors and breams have different minimums. Unless the AI is sure of the species,
        // the strictest rule among its other guesses decides the flag, so a wrong name cannot make a
        // small fish look fine.
        if (f.confidence !== "high")
          for (const id of f.candidates) {
            const c = findSpecies(id);
            if (!c) continue;
            const j = judge(c, f, own);
            if (RANK[j.flag] > RANK[flag]) {
              flag = j.flag;
              measure = false;
              why = `${j.why} ${t.batchIfItIs(name(c))}`;
            }
          }
        return { n: i + 1, f: own === undefined ? f : { ...f, lengthCm: own, unsure: false }, s, flag, why, measure };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fish, date, t, typed, rulerSeen],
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

  const home = (
    <Link href="/" className={textButtonClass}>
      {t.cancel}
    </Link>
  );
  const locked = plan !== null && !tier(plan.tier).batch;

  // ---------- no photo yet
  if (step === "start" || !photo) {
    return (
      <Screen title={t.batchTitle} large={false} leading={home}>
        <p className="mt-3 px-1 text-body text-label2">{t.batchHow}</p>
        <div className="mt-8">
          {locked ? (
            <PlanSheet
              open={!sheetClosed}
              kind="tier"
              plan={plan}
              onClose={() => {
                setSheetClosed(true);
                router.push("/");
              }}
            />
          ) : (
            <>
              <CameraInput to="/batch" ariaLabel={t.batchTake} className={primaryClass}>
                <CameraIcon size={22} />
                {t.batchTake}
              </CameraInput>
              <CameraInput to="/batch" library ariaLabel={t.batchChoose} className={`${textButtonClass} mt-1 w-full`}>
                {t.batchChoose}
              </CameraInput>
            </>
          )}
        </div>
        {plan && (
          <p className="mt-4 px-4 text-center text-footnote text-label2">
            {t.plansLeft(plan.left, plan.allowance)}
            <br />
            {t.uses2Note}
          </p>
        )}
      </Screen>
    );
  }

  // ---------- measuring
  if (step === "measuring") {
    return (
      <Screen title={t.batchTitle} large={false} leading={home}>
        <div className="relative mt-2 overflow-hidden rounded-[22px] bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" className="w-full opacity-85" />
          <div className="absolute inset-x-0 bottom-0 h-1.5 overflow-hidden bg-black/30">
            <div className="h-full w-1/3 animate-[scan_1.2s_ease-in-out_infinite] bg-white/90" />
          </div>
        </div>
        <p className="mt-6 text-center text-title3 font-semibold" aria-live="polite">
          {t.batchMeasuring}
        </p>
        {slow && (
          <p className="mt-2 text-center text-body text-limit" aria-live="polite">
            {t.measuringSlow}
          </p>
        )}
      </Screen>
    );
  }

  // ---------- result
  const planFail = failed === "allowance" || failed === "tier";
  return (
    <Screen
      title={t.batchTitle}
      large={false}
      leading={home}
    >
      <div className="relative mt-2 overflow-hidden rounded-[22px] bg-black">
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
              className={`absolute left-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-caption font-semibold text-white ${TAG_BG[r.flag]} ${
                r.f.box.y0 < 0.07 ? "top-0" : "-top-1 -translate-y-full"
              }`}
            >
              {r.n}
              {r.flag === "check" ? ` ${t.batchCheckThis}` : r.measure ? ` ${t.measureIt}` : r.flag === "hand" ? ` ${t.batchByHand}` : ""}
            </span>
          </div>
        ))}
      </div>

      {failed ? (
        <div role="alert" className="mt-4 px-4">
          <p className="text-footnote text-limit">{planFail ? t.limitBody : t.aiFail[failed]}</p>
          {!planFail && (
            <TextButton
              className="-ms-2"
              onClick={() => {
                setFailed(null);
                setSlow(false);
                setStep("measuring");
              }}
            >
              {t.tryAgain}
            </TextButton>
          )}
          {planFail && <PlanSheet open={!sheetClosed} kind={failed} plan={plan} onClose={() => setSheetClosed(true)} />}
        </div>
      ) : (
        <>
          <p className="mt-5 px-1 text-title2 font-bold">{t.batchFound(rows.length)}</p>
          {rows.length > 0 && <LocationAsk ready={typing === null} delayMs={2500} onYes={() => shareToMap("batch", mapFish())} />}
          {((!rulerOk && rows.length > 0) || over.length > 0) && (
            <div className="mt-1 space-y-1 px-1">
              {!rulerOk && rows.length > 0 && <p className="text-subhead font-semibold text-limit">{t.batchNoRuler}</p>}
              {over.map(({ s, n }) => (
                <p key={s.id} className="text-subhead font-semibold text-release">
                  {t.batchOver(name(s), n, (boat ? s.perBoat : s.perPerson) ?? 0, boat)}
                </p>
              ))}
            </div>
          )}

          <Section header={t.batchLimitFor} plain>
            <Segmented
              label={t.batchLimitFor}
              value={boat}
              onChange={setBoat}
              options={[
                { value: false, label: t.batchAngler },
                { value: true, label: t.batchBoat },
              ]}
            />
          </Section>

          <Section>
            {rows.map((r) => (
              <div key={r.n} className="ios-row relative flex items-start gap-3 px-4 py-[11px]" style={{ "--sep": "56px" } as React.CSSProperties}>
                <span className={`mt-px flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-footnote font-semibold text-white ${TAG_BG[r.flag]}`}>
                  {r.n}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-body">
                    <span className="font-semibold">{r.s ? name(r.s) : t.batchUnknownName}</span>
                    {!r.s && r.f.candidates.length > 0 && (
                      <span className="text-label2">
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
                    {r.f.lengthCm !== null && (
                      <span className="text-label2">
                        , {r.f.lengthCm} {t.cm}
                      </span>
                    )}
                  </p>
                  <p className={`mt-0.5 text-footnote ${r.flag === "check" ? "font-semibold text-release" : r.flag === "hand" ? "font-semibold text-limit" : "text-label2"}`}>
                    {r.flag === "check" ? `${t.batchCheckThis}: ` : r.measure ? `${t.measureIt}: ` : r.flag === "hand" ? `${t.batchByHand}: ` : ""}
                    {r.why}
                  </p>
                  {r.measure && (
                    <button
                      type="button"
                      onClick={() => {
                        track("type_length_start", { measureIt: true, batch: true });
                        setEntry("");
                        setTyping(r.n);
                      }}
                      className={`${borderedClass} mt-2 text-subhead`}
                    >
                      {t.typeLength}
                    </button>
                  )}
                  {fleetBoat && batchId && r.flag !== "ok" && (
                    <div className="mt-2 flex gap-2" role="group" aria-label={t.whatDid}>
                      {(["released", "kept"] as const).map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => {
                            setActions((x) => ({ ...x, [r.n]: a }));
                            shareFish([{ id: `${batchId}-${r.n}`, kind: "action", action: a }]);
                            track("fleet_action", { batch: true, flag: r.flag, action: a });
                          }}
                          aria-pressed={actions[r.n] === a}
                          className={`${borderedClass} text-subhead ${actions[r.n] === a ? "!bg-accent !text-on-accent" : ""}`}
                        >
                          {a === "released" ? t.didRelease : t.didKeep}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </Section>
        </>
      )}

      <Sheet open={typing !== null} onClose={() => setTyping(null)} title={t.typeLength}>
        <div className="flex items-baseline justify-center gap-1.5 py-4" dir="ltr">
          <input
            autoFocus
            inputMode="decimal"
            value={entry}
            onChange={(e) => setEntry(digits(e.target.value))}
            placeholder="0"
            aria-label={t.length}
            className="w-28 bg-transparent text-center text-[44px] font-semibold tabular-nums leading-[52px] outline-none placeholder:text-label3"
          />
          <span className="text-title3 text-label2">{t.cm}</span>
        </div>
        <PrimaryButton
          disabled={!(Number(entry) > 0)}
          onClick={() => {
            const cm = Number(entry);
            if (typing !== null && cm > 0) {
              setTyped((x) => ({ ...x, [typing]: cm }));
              track("batch_length_typed", { lengthCm: cm });
            }
            setTyping(null);
          }}
        >
          {t.check}
        </PrimaryButton>
      </Sheet>

      <div className="mt-8">
        <CameraInput to="/batch" ariaLabel={t.batchAgain} className={primaryClass}>
          <CameraIcon size={22} />
          {t.batchAgain}
        </CameraInput>
        <Link href="/" className={`${textButtonClass} mt-1 w-full`}>
          {t.home}
        </Link>
      </div>
    </Screen>
  );
}

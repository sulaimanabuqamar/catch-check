"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { findSpecies, SPECIES, Species } from "@/data/species";
import { check, type VerdictType } from "@/lib/verdict";
import {
  feedbackDone,
  getPhoto,
  isUpload,
  keptToday,
  markKept,
  saveCheck,
  setFeedbackDone,
  setPhoto,
  type CheckRecord,
} from "@/lib/store";
import { apiCall, idHeaders, setScreen, track } from "@/lib/track";
import FeedbackForm from "@/components/FeedbackForm";
import { estimate, type EstimateFail } from "@/lib/estimate";
import { shortReason, VERDICT_BG } from "@/lib/reason";
import { useLang } from "@/components/useLang";
import CameraInput from "@/components/CameraInput";
import FishPhoto from "@/components/FishPhoto";
import { CameraIcon } from "@/components/icons";
import { shareFish, useFleetMe } from "@/components/useFleetMe";
import LocationAsk from "@/components/LocationAsk";
import { shareToMap } from "@/lib/location";

type Pt = { x: number; y: number };
type Step =
  | "start"
  | "estimating"
  | "review"
  | "measure"
  | "fish"
  | "verdict"
  | "feedback";

export default function CheckPage() {
  const { t, name } = useLang();
  const router = useRouter();
  const photo = getPhoto();
  const [step, setStep] = useState<Step>(photo ? "estimating" : "start");
  const [species, setSpecies] = useState<Species | null>(null);
  const [cands, setCands] = useState<Species[]>([]); // AI's likely fish when it isn't sure
  const [length, setLength] = useState("");
  const [noRuler, setNoRuler] = useState(false); // the AI looked and found no readable ruler
  const [guess, setGuess] = useState(false); // the AI's length is a guess with no ruler in the photo
  const [askLength, setAskLength] = useState(false); // no length yet, for any reason
  const [unsure, setUnsure] = useState(false); // the AI's two readings disagree: angler should check
  const [failed, setFailed] = useState<EstimateFail | null>(null); // why there is no AI reading
  const [slow, setSlow] = useState(false); // still measuring after 10 s
  const [q, setQ] = useState("");
  const [pts, setPts] = useState<Pt[]>([]);
  const [rulerCm, setRulerCm] = useState(10);
  const [aspect, setAspect] = useState(1);
  const [result, setResult] = useState<{
    rec: CheckRecord;
    v: VerdictType;
    before: number;
  } | null>(null);
  const [answered, setAnswered] = useState(false);
  // what the AI said, to compare with what the angler finally checked
  const [tapped, setTapped] = useState(false);
  const [trainId, setTrainId] = useState<string | null>(null); // the photo was kept for training
  const boat = useFleetMe(); // the boat this fisherman joined, if any: checks are shared with its owner
  const [fleetId, setFleetId] = useState<string | null>(null);
  const [ai, setAi] = useState<{
    speciesId: string | null;
    lengthCm: number | null;
  } | null>(null);

  useEffect(() => setScreen(`check:${step}`), [step]);

  // a new photo (from the camera button) restarts the flow
  const [lastPhoto, setLastPhoto] = useState(photo);
  if (photo !== lastPhoto) {
    setLastPhoto(photo);
    setStep(photo ? "estimating" : "start");
    setSpecies(null);
    setCands([]);
    setLength("");
    setNoRuler(false);
    setGuess(false);
    setAskLength(false);
    setPts([]);
    setResult(null);
    setAnswered(false);
  }

  // ask the AI for the fish and its length as soon as there is a photo
  useEffect(() => {
    if (!photo || step !== "estimating") return;
    let live = true;
    setFailed(null);
    setSlow(false);
    const slowTimer = setTimeout(() => live && setSlow(true), 10000);
    estimate(photo, isUpload()).then((r) => {
      clearTimeout(slowTimer);
      if (!live) return;
      const g = "fail" in r ? null : r;
      setFailed("fail" in r ? r.fail : null);
      setAi(g ? { speciesId: g.speciesId, lengthCm: g.lengthCm } : null);
      setTrainId(g?.trainId ?? null);
      const s = g?.speciesId ? (findSpecies(g.speciesId) ?? null) : null;
      setSpecies(s);
      setCands(
        (g?.candidates ?? [])
          .map((id) => findSpecies(id))
          .filter((x): x is Species => Boolean(x)),
      );
      if (g?.lengthCm != null) setLength(String(g.lengthCm));
      if (g?.points) {
        const { a, b, snout, tail, rulerCm: cm } = g.points;
        setPts([a, b, snout, tail]);
        setRulerCm(cm);
      }
      setNoRuler(Boolean(g) && g!.lengthCm == null);
      setAskLength(!g || g.lengthCm == null);
      setUnsure(Boolean(g?.unsure) && g!.lengthCm != null);
      setGuess(Boolean(g) && g!.lengthCm != null && !g!.ruler && !g!.points);
      setStep("review");
    });
    return () => {
      live = false;
      clearTimeout(slowTimer);
    };
  }, [photo, step]);

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return k
      ? SPECIES.filter((s) =>
          [s.local, s.ar, s.en ?? ""].some((n) => n.toLowerCase().includes(k)),
        )
      : SPECIES;
  }, [q]);

  useEffect(() => {
    const k = q.trim();
    if (k.length < 2) return;
    const id = setTimeout(
      () =>
        track("fish_search", {
          q: k.slice(0, 40),
          results: list.length,
          in: "check",
        }),
      1200,
    );
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, (a.y - b.y) * aspect);
  const measured =
    pts.length === 4 && dist(pts[0], pts[1]) > 0
      ? Math.round(
          (dist(pts[2], pts[3]) / dist(pts[0], pts[1])) * rulerCm * 2,
        ) / 2
      : null;

  function finish() {
    // after the first verdict on this phone, ask for feedback once
    if (!feedbackDone()) {
      setStep("feedback");
      return;
    }
    setPhoto(null);
    router.push("/");
  }

  function pick(s: Species, via: "list" | "candidate") {
    track("species_pick", { id: s.id, via, aiSpecies: ai?.speciesId ?? null });
    setSpecies(s);
  }

  function runCheck(s: Species) {
    const cm = length.trim() === "" ? null : Number(length);
    const before = keptToday(s.id);
    const v = check(
      s,
      cm !== null && !Number.isNaN(cm) ? cm : null,
      before,
    ).type;
    const rec = saveCheck({ speciesId: s.id, lengthCm: cm, verdict: v });
    track("verdict", {
      upload: isUpload(),
      speciesId: s.id,
      lengthCm: cm,
      verdict: v,
      keptBefore: before,
      withPhoto: Boolean(photo),
      aiSpecies: ai?.speciesId ?? null,
      aiLength: ai?.lengthCm ?? null,
      lengthEdited: ai?.lengthCm != null && cm !== ai.lengthCm,
      speciesChanged: ai?.speciesId != null && s.id !== ai.speciesId,
      measuredByTap: tapped,
    });
    // a photo shared for training gets what the angler confirmed as its label
    if (trainId)
      apiCall("/api/train/label", {
        method: "POST",
        headers: { "content-type": "application/json", ...idHeaders() },
        body: JSON.stringify({ id: trainId, speciesId: s.id, lengthCm: cm, verdict: v }),
      }).catch(() => {});
    if (boat) {
      const id = crypto.randomUUID();
      setFleetId(id);
      shareFish([{ id, kind: "single", species: s.id, lengthCm: cm, result: v }]);
    }
    // catch map (only if location sharing is on): this fish, and whether it was too small
    shareToMap("single", [{ species: s.id, flagged: v === "RELEASE" }]);
    setResult({ rec, v, before });
    setStep("verdict");
  }

  const nudge = (d: number) => {
    const n = Number(length) || 0;
    setLength(String(Math.max(0, Math.round((n + d) * 2) / 2)));
    setUnsure(false);
  };

  // ---------- feedback after the first verdict
  if (step === "feedback") {
    const done = () => {
      setFeedbackDone();
      setPhoto(null);
      router.push("/");
    };
    return <FeedbackForm source="first_verdict" onDone={done} skippable />;
  }

  // ---------- no photo yet
  if (step === "start") {
    return (
      <div className="flex min-h-[70dvh] flex-col justify-center gap-4">
        <CameraInput
          ariaLabel={t.takePhoto}
          className="flex h-40 flex-col items-center justify-center gap-2 rounded-3xl bg-sea text-xl font-medium text-white"
        >
          <CameraIcon />
          {t.takePhoto}
        </CameraInput>
        <CameraInput
          library
          ariaLabel={t.choosePhoto}
          className="flex h-14 items-center justify-center rounded-2xl border-2 border-sea bg-white text-lg font-medium text-sea"
        >
          {t.choosePhoto}
        </CameraInput>
        <button
          onClick={() => {
            track("type_length_start");
            setStep("review");
          }}
          className="h-14 rounded-2xl border-2 border-line bg-white text-lg font-medium"
        >
          {t.typeLength}
        </button>
      </div>
    );
  }

  // ---------- AI is measuring
  if (step === "estimating" && photo) {
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-3xl bg-ink">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            className="aspect-[4/3] w-full object-cover opacity-80"
          />
          <div className="absolute inset-x-0 bottom-0 h-2 overflow-hidden bg-ink/40">
            <div className="h-full w-1/3 animate-[scan_1.2s_ease-in-out_infinite] bg-sand" />
          </div>
        </div>
        <p className="text-center text-xl font-bold" aria-live="polite">
          {t.measuring}
        </p>
        {slow && (
          <p className="text-center text-lg text-limit" aria-live="polite">
            {t.measuringSlow}
          </p>
        )}
      </div>
    );
  }

  // ---------- pick the fish
  if (step === "fish") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t.whichFish}</h1>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.searchFish}
          className="h-12 w-full rounded-2xl border-2 border-line bg-white px-4 text-lg"
        />
        <ul className="grid grid-cols-2 gap-3">
          {list.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => {
                  pick(s, "list");
                  setStep("review");
                }}
                className="block w-full text-start"
              >
                <FishPhoto
                  id={s.id}
                  alt={name(s)}
                  className="aspect-[4/3] w-full rounded-2xl"
                />
                <p className="pt-2 font-bold">{name(s)}</p>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // ---------- measure by tapping (fallback when no ruler was read)
  if (step === "measure" && photo) {
    const prompts = [t.tapZero, t.tapMark(rulerCm), t.tapNose, t.tapTail];
    return (
      <div className="space-y-4">
        <p className="text-center text-xl font-bold" aria-live="polite">
          {measured === null ? prompts[pts.length] : `${measured} ${t.cm}`}
        </p>
        <div className="relative overflow-hidden rounded-3xl bg-ink">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            className="w-full select-none"
            onLoad={(e) =>
              setAspect(
                e.currentTarget.naturalHeight / e.currentTarget.naturalWidth ||
                  1,
              )
            }
            onClick={(e) => {
              if (pts.length >= 4) return;
              const r = e.currentTarget.getBoundingClientRect();
              setPts([
                ...pts,
                {
                  x: (e.clientX - r.left) / r.width,
                  y: (e.clientY - r.top) / r.height,
                },
              ]);
            }}
          />
          <Marks pts={pts} />
        </div>
        {pts.length === 1 && (
          <div className="flex items-center justify-center gap-3">
            {[5, 10, 20, 30].map((cm) => (
              <button
                key={cm}
                onClick={() => setRulerCm(cm)}
                className={`h-11 min-w-14 rounded-full px-3 font-medium ${rulerCm === cm ? "bg-ink text-white" : "bg-white"}`}
              >
                {cm} {t.cm}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setPts(pts.slice(0, -1))}
            disabled={!pts.length}
            className="h-14 rounded-2xl border-2 border-line bg-white text-lg font-medium disabled:opacity-40"
          >
            {t.undo}
          </button>
          <button
            disabled={measured === null}
            onClick={() => {
              if (measured !== null) setLength(String(measured));
              setTapped(true);
              track("measure_tap_done", { lengthCm: measured, rulerCm });
              setNoRuler(false);
              setGuess(false);
              setAskLength(false);
              setStep("review");
            }}
            className="h-14 rounded-2xl bg-sea text-lg font-medium text-white disabled:opacity-40"
          >
            {t.next}
          </button>
        </div>
      </div>
    );
  }

  // ---------- verdict
  if (step === "verdict" && species && result) {
    const { v, rec, before } = result;
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-3xl">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt={name(species)}
              className="aspect-[4/3] w-full object-cover"
            />
          ) : (
            <FishPhoto
              id={species.id}
              alt={name(species)}
              className="aspect-[4/3] w-full"
            />
          )}
          <div
            className={`stamp absolute inset-x-0 bottom-0 px-5 py-4 text-white ${VERDICT_BG[v]}`}
          >
            <p className="text-[clamp(2.4rem,13vw,3.6rem)] font-bold leading-none">
              {t[v]}
            </p>
            <p className="mt-2 text-lg">{shortReason(t, species, v, before)}</p>
          </div>
        </div>
        <div className="flex items-baseline justify-between">
          <p className="text-2xl font-bold">{name(species)}</p>
          {rec.lengthCm !== null && (
            <p className="text-2xl">
              {rec.lengthCm} {t.cm}
            </p>
          )}
        </div>

        <LocationAsk onYes={() => shareToMap("single", [{ species: species.id, flagged: v === "RELEASE" }])} />

        {v === "KEEP" ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                markKept(rec.id, true);
                track("kept_choice", { kept: true, speciesId: species.id });
                if (fleetId) shareFish([{ id: fleetId, kind: "action", action: "kept" }]);
                finish();
              }}
              className="h-16 rounded-2xl bg-keep text-lg font-bold text-white"
            >
              {t.keepIt}
            </button>
            <button
              onClick={() => {
                track("kept_choice", { kept: false, speciesId: species.id });
                if (fleetId) shareFish([{ id: fleetId, kind: "action", action: "released" }]);
                finish();
              }}
              className="h-16 rounded-2xl border-2 border-line bg-white text-lg font-medium"
            >
              {t.releaseIt}
            </button>
          </div>
        ) : boat && fleetId && !answered ? (
          // on a fleet boat: the owner sees what was done with a fish that should not be kept
          <div>
            <p className="text-center text-xl font-bold">{t.whatDid}</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {(["released", "kept"] as const).map((a) => (
                <button
                  key={a}
                  onClick={() => {
                    track("fleet_action", { verdict: v, action: a, speciesId: species.id });
                    shareFish([{ id: fleetId, kind: "action", action: a }]);
                    setAnswered(true);
                  }}
                  className="h-14 rounded-2xl border-2 border-line bg-white text-lg font-bold"
                >
                  {a === "released" ? t.didRelease : t.didKeep}
                </button>
              ))}
            </div>
          </div>
        ) : answered ? (
          <button
            onClick={finish}
            className="h-16 w-full rounded-2xl bg-ink text-lg font-bold text-white"
          >
            {t.done}
          </button>
        ) : (
          <div>
            <p className="text-center text-xl font-bold">{t.wouldYou}</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[true, false].map((yes) => (
                <button
                  key={String(yes)}
                  onClick={() => {
                    track("proof_answer", {
                      speciesId: species.id,
                      verdict: v,
                      wouldHaveKept: yes,
                    });
                    setAnswered(true);
                  }}
                  className="h-14 rounded-2xl border-2 border-line bg-white text-lg font-bold"
                >
                  {yes ? t.yes : t.no}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- review: the guess, editable
  const needsLength =
    species !== null &&
    species.minCm !== null &&
    !species.protected?.some((p) => !p.from);
  const canCheck = species !== null && (!needsLength || length.trim() !== "");
  return (
    <div className="space-y-5">
      {photo && (
        <div className="relative overflow-hidden rounded-3xl bg-ink">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            className="w-full"
            onLoad={(e) =>
              setAspect(
                e.currentTarget.naturalHeight / e.currentTarget.naturalWidth ||
                  1,
              )
            }
          />
          {pts.length === 4 && <Marks pts={pts} />}
        </div>
      )}

      {failed && (
        <div role="alert" className="space-y-3">
          <p className="text-lg font-bold text-limit">{t.aiFail[failed]}</p>
          {failed === "allowance" || failed === "tier" ? (
            <Link
              href="/plans"
              className="flex h-14 w-full items-center justify-center rounded-2xl bg-sea text-lg font-bold text-white"
            >
              {t.plansSeePlans}
            </Link>
          ) : (
            <button
              onClick={() => setStep("estimating")}
              className="h-14 w-full rounded-2xl bg-sea text-lg font-bold text-white"
            >
              {t.tryAgain}
            </button>
          )}
        </div>
      )}

      {species ? (
        <button
          onClick={() => setStep("fish")}
          className="flex w-full items-center gap-3 text-start"
        >
          <FishPhoto
            id={species.id}
            alt={name(species)}
            className="h-16 w-24 rounded-xl"
          />
          <span className="flex-1 text-xl font-bold">{name(species)}</span>
          <span className="px-2 font-medium text-sea">{t.change}</span>
        </button>
      ) : cands.length > 0 ? (
        <div>
          <p className="text-ink-soft">{t.oneOfThese}</p>
          <ul className="mt-2 divide-y divide-line">
            {cands.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => pick(c, "candidate")}
                  className="flex w-full items-center gap-3 py-2 text-start"
                >
                  <FishPhoto
                    id={c.id}
                    alt={name(c)}
                    className="h-14 w-20 rounded-xl"
                  />
                  <span className="flex-1 text-lg font-bold">{name(c)}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            onClick={() => setStep("fish")}
            className="mt-2 h-12 w-full rounded-2xl border-2 border-sea bg-white font-bold text-sea"
          >
            {t.somethingElse}
          </button>
        </div>
      ) : (
        <button
          onClick={() => setStep("fish")}
          className="h-16 w-full rounded-2xl border-2 border-sea bg-white text-lg font-bold text-sea"
        >
          {t.whichFish}
        </button>
      )}

      <div className="border-y border-line py-4">
        <p className={unsure ? "font-bold text-limit" : "text-ink-soft"}>
          {noRuler
            ? t.noRuler
            : askLength
              ? t.typeLength
              : guess
                ? t.guessLength
                : unsure
                  ? t.checkLength
                  : t.length}
        </p>
        <div className="mt-2 flex items-center justify-between gap-2" dir="ltr">
          <button
            onClick={() => nudge(-0.5)}
            aria-label="−0.5"
            className="h-14 w-14 rounded-full bg-white text-3xl font-bold"
          >
            −
          </button>
          <div className="flex items-baseline gap-2">
            <input
              inputMode="decimal"
              value={length}
              onChange={(e) => {
                setLength(e.target.value.replace(/[^0-9.]/g, ""));
                setUnsure(false);
              }}
              placeholder="0"
              aria-label={t.length}
              className="w-32 bg-transparent text-center text-5xl font-bold outline-none"
            />
            <span className="text-2xl">{t.cm}</span>
          </div>
          <button
            onClick={() => nudge(0.5)}
            aria-label="+0.5"
            className="h-14 w-14 rounded-full bg-white text-3xl font-bold"
          >
            +
          </button>
        </div>
        {photo && (askLength || pts.length === 4) && (
          <button
            onClick={() => setStep("measure")}
            className="mt-3 w-full text-center font-medium text-sea underline"
          >
            {pts.length === 4 ? t.adjust : t.measureByTap}
          </button>
        )}
      </div>

      <button
        onClick={() => species && runCheck(species)}
        disabled={!canCheck}
        className="h-16 w-full rounded-2xl bg-sea text-xl font-bold text-white disabled:opacity-40"
      >
        {t.check}
      </button>
    </div>
  );
}

/** Ruler marks (sand) and nose/tail (sea) with the lines between them, drawn over the photo. */
function Marks({ pts }: { pts: Pt[] }) {
  return (
    <>
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
      >
        {pts.length >= 2 && (
          <line
            x1={pts[0].x * 100}
            y1={pts[0].y * 100}
            x2={pts[1].x * 100}
            y2={pts[1].y * 100}
            stroke="#e8d9b5"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {pts.length >= 4 && (
          <line
            x1={pts[2].x * 100}
            y1={pts[2].y * 100}
            x2={pts[3].x * 100}
            y2={pts[3].y * 100}
            stroke="#ffffff"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      {pts.map((p, i) => (
        <span
          key={i}
          className={`pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white ${i < 2 ? "bg-sand" : "bg-sea"}`}
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
        />
      ))}
    </>
  );
}

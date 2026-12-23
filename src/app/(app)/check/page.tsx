"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { findSpecies, SPECIES, Species } from "@/data/species";
import { digits, searchSpecies } from "@/lib/search";
import { check, tooClose, type VerdictType } from "@/lib/verdict";
import {
  feedbackDone,
  getPhoto,
  isUpload,
  keptToday,
  markKept,
  saveCheck,
  setFeedbackDone,
  setPhoto,
  takeTypeNext,
  type CheckRecord,
} from "@/lib/store";
import { apiCall, idHeaders, setScreen, track } from "@/lib/track";
import FeedbackForm from "@/components/FeedbackForm";
import { estimate, type EstimateFail, type Guess } from "@/lib/estimate";
import { addPending, getPending, removePending } from "@/lib/pending";
import { shortReason, VERDICT_BG } from "@/lib/reason";
import { useLang } from "@/components/useLang";
import CameraInput from "@/components/CameraInput";
import FishPhoto from "@/components/FishPhoto";
import { CameraIcon } from "@/components/icons";
import { borderedClass, primaryClass, PrimaryButton, Row, Screen, SearchField, Section, Segmented, TextButton, textButtonClass } from "@/components/ios";
import PlanSheet from "@/components/PlanSheet";
import { usePlan } from "@/components/usePlan";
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
  | "tooClose"
  | "feedback"
  | "queued";

export default function CheckPage() {
  const { t, name } = useLang();
  const router = useRouter();
  const photo = getPhoto();
  const [step, setStep] = useState<Step>(() => (photo ? "estimating" : takeTypeNext() ? "review" : "start"));
  const [species, setSpecies] = useState<Species | null>(null);
  const [cands, setCands] = useState<Species[]>([]); // AI's likely fish when it isn't sure
  const [length, setLength] = useState("");
  const [noRuler, setNoRuler] = useState(false); // the AI looked and found no readable ruler
  const [guess, setGuess] = useState(false); // the AI's length is a guess with no ruler in the photo
  const [touched, setTouched] = useState(false); // the angler typed or measured the length themselves
  const [askLength, setAskLength] = useState(false); // no length yet, for any reason
  const [unsure, setUnsure] = useState(false); // the AI's two readings disagree: angler should check
  const [failed, setFailed] = useState<EstimateFail | null>(null); // why there is no AI reading
  const [slow, setSlow] = useState(false); // still measuring after 10 s
  const [q, setQ] = useState("");
  const [focusLength, setFocusLength] = useState(false); // open the keyboard on the length (after "Measure it")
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
  const { plan } = usePlan();
  const [sheetClosed, setSheetClosed] = useState(false);
  const [unitUnclear, setUnitUnclear] = useState(false); // inches or centimetres? the AI could not tell
  // a photo checked while waiting for signal: its stored answer is used, the AI is not asked again
  const pendingGuess = useRef<Guess | null>(null);
  const [openQueued, setOpenQueued] = useState(false); // opening a photo that is still waiting for signal
  const [pendingId, setPendingId] = useState<string | null>(null);
  const boat = useFleetMe(); // the boat this fisherman joined, if any: checks are shared with its owner
  const [fleetId, setFleetId] = useState<string | null>(null);
  const [ai, setAi] = useState<{
    speciesId: string | null;
    lengthCm: number | null;
  } | null>(null);

  useEffect(() => setScreen(`check:${step}`), [step]);

  // /check?pending=<id>: a photo that waited for signal and has been checked since
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("pending");
    if (!id) return;
    getPending(id)
      .then((p) => {
        if (!p) return;
        pendingGuess.current = p.status === "ready" && p.guess ? p.guess : null;
        setOpenQueued(p.status === "waiting" || p.status === "checking");
        setPendingId(p.id);
        setPhoto(new File([p.photo], "photo.jpg", { type: p.photo.type || "image/jpeg" }), p.upload);
        track("pending_open", { status: p.status });
      })
      .catch(() => {});
  }, []);

  // a new photo (from the camera button) restarts the flow
  const [lastPhoto, setLastPhoto] = useState(photo);
  if (photo !== lastPhoto) {
    setLastPhoto(photo);
    setStep(photo ? (openQueued ? "queued" : "estimating") : "start");
    setOpenQueued(false);
    setSpecies(null);
    setCands([]);
    setLength("");
    setNoRuler(false);
    setGuess(false);
    setTouched(false);
    setFocusLength(false);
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
    const stored = pendingGuess.current;
    pendingGuess.current = null;
    (stored ? Promise.resolve(stored) : estimate(photo, isUpload())).then(async (r) => {
      clearTimeout(slowTimer);
      if (!live) return;
      // no signal: keep the photo on the phone and check it by itself later
      if ("fail" in r && r.fail === "offline" && !pendingId) {
        try {
          const blob = await (await fetch(photo)).blob();
          const id = await addPending(blob, isUpload());
          if (!live) return;
          setPendingId(id);
          setStep("queued");
          return;
        } catch {}
      }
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
      setUnitUnclear(Boolean(g?.unitUnclear));
      setNoRuler(Boolean(g) && g!.lengthCm == null && !g!.unitUnclear);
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
    return searchSpecies(SPECIES, q);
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
    // the AI's own guess, just over the minimum: no answer until the fish is measured. Nothing is saved yet.
    if (v === "KEEP" && guess && !touched && tooClose(s, cm)) {
      track("measure_it", { speciesId: s.id, lengthCm: cm, upload: isUpload() });
      setStep("tooClose");
      return;
    }
    const rec = saveCheck({ speciesId: s.id, lengthCm: cm, verdict: v });
    if (pendingId) removePending(pendingId).catch(() => {});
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
    setTouched(true);
    setUnsure(false);
  };

  const cancel = (
    <Link
      href="/"
      onClick={() => {
        track("check_cancel", { step });
        setPhoto(null);
      }}
      className={textButtonClass}
    >
      {t.cancel}
    </Link>
  );

  // ---------- feedback after the first verdict
  if (step === "feedback") {
    const done = () => {
      setFeedbackDone();
      setPhoto(null);
      router.push("/");
    };
    return <FeedbackForm source="first_verdict" onDone={done} skippable />;
  }

  // ---------- no signal: the photo waits on the phone
  if (step === "queued") {
    return (
      <Screen title={t.checkAFish} large={false}>
        <div className="flex min-h-[62dvh] flex-col justify-center text-center">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="mx-auto mb-6 aspect-[4/3] w-2/3 rounded-[18px] object-cover" />
          )}
          <h2 className="text-title2 font-bold">{t.queuedTitle}</h2>
          <p className="mx-auto mt-2 max-w-[22rem] text-body text-label2">{t.queuedBody}</p>
          <div className="mt-8">
            <PrimaryButton
              onClick={() => {
                setPhoto(null);
                router.push("/");
              }}
            >
              {t.done}
            </PrimaryButton>
            <TextButton
              className="mt-1 w-full"
              onClick={() => {
                track("type_length_start", { queued: true });
                setAskLength(true);
                setStep("review");
              }}
            >
              {t.typeLength}
            </TextButton>
          </div>
        </div>
      </Screen>
    );
  }

  // ---------- no photo yet
  if (step === "start") {
    return (
      <Screen title={t.checkAFish} large={false} leading={cancel}>
        <div className="flex min-h-[62dvh] flex-col justify-center">
          <CameraInput ariaLabel={t.takePhoto} className={primaryClass}>
            <CameraIcon size={22} />
            {t.takePhoto}
          </CameraInput>
          <CameraInput library ariaLabel={t.choosePhoto} className={`${textButtonClass} mt-2 w-full`}>
            {t.choosePhoto}
          </CameraInput>
          <TextButton
            className="w-full"
            onClick={() => {
              track("type_length_start");
              setStep("review");
            }}
          >
            {t.typeLength}
          </TextButton>
        </div>
      </Screen>
    );
  }

  // ---------- AI is measuring
  if (step === "estimating" && photo) {
    return (
      <Screen title={t.checkAFish} large={false} leading={cancel}>
        <div className="relative mt-2 overflow-hidden rounded-[22px] bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" className="aspect-[4/3] w-full object-cover opacity-85" />
          <div className="absolute inset-x-0 bottom-0 h-1.5 overflow-hidden bg-black/30">
            <div className="h-full w-1/3 animate-[scan_1.2s_ease-in-out_infinite] bg-white/90" />
          </div>
        </div>
        <p className="mt-6 text-center text-title3 font-semibold" aria-live="polite">
          {t.measuring}
        </p>
        {slow && (
          <p className="mt-2 text-center text-body text-limit" aria-live="polite">
            {t.measuringSlow}
          </p>
        )}
      </Screen>
    );
  }

  // ---------- pick the fish
  if (step === "fish") {
    return (
      <Screen
        title={t.whichFish}
        large={false}
        leading={
          <TextButton onClick={() => setStep("review")}>{t.cancel}</TextButton>
        }
      >
        <div className="sticky top-[calc(env(safe-area-inset-top)+44px)] z-20 -mx-4 bg-bg px-4 pb-2 pt-1">
          <SearchField value={q} onChange={setQ} placeholder={t.searchFish} />
        </div>
        <Section>
          {list.map((s) => (
            <Row
              key={s.id}
              inset={84}
              leading={<FishPhoto id={s.id} alt="" thumb className="h-[42px] w-[56px] rounded-[10px]" />}
              sub={s.minCm !== null ? `${s.minCm} ${t.cm}` : undefined}
              checked={species?.id === s.id}
              onClick={() => {
                pick(s, "list");
                setStep("review");
              }}
            >
              {name(s)}
            </Row>
          ))}
        </Section>
      </Screen>
    );
  }

  // ---------- measure by tapping (fallback when no ruler was read)
  if (step === "measure" && photo) {
    const prompts = [t.tapZero, t.tapMark(rulerCm), t.tapNose, t.tapTail];
    return (
      <Screen
        title={t.measureByTap}
        large={false}
        leading={
          <TextButton onClick={() => setStep("review")}>{t.cancel}</TextButton>
        }
      >
        <p className="mt-2 min-h-[50px] text-center text-title3 font-semibold" aria-live="polite">
          {measured === null ? prompts[pts.length] : `${measured} ${t.cm}`}
        </p>
        <div className="relative mt-2 overflow-hidden rounded-[22px] bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            className="w-full select-none"
            onLoad={(e) => setAspect(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth || 1)}
            onClick={(e) => {
              if (pts.length >= 4) return;
              const r = e.currentTarget.getBoundingClientRect();
              setPts([...pts, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }]);
            }}
          />
          <Marks pts={pts} />
        </div>
        {pts.length === 1 && (
          <div className="mt-4">
            <Segmented
              label={t.tapMark(rulerCm)}
              value={rulerCm}
              onChange={setRulerCm}
              options={[5, 10, 20, 30].map((cm) => ({ value: cm, label: `${cm} ${t.cm}` }))}
            />
          </div>
        )}
        <div className="mt-6 flex items-center gap-3">
          <TextButton onClick={() => setPts(pts.slice(0, -1))} disabled={!pts.length} className="px-4">
            {t.undo}
          </TextButton>
          <PrimaryButton
            disabled={measured === null}
            onClick={() => {
              if (measured !== null) setLength(String(measured));
              setTouched(true);
              setTapped(true);
              track("measure_tap_done", { lengthCm: measured, rulerCm });
              setNoRuler(false);
              setGuess(false);
              setAskLength(false);
              setStep("review");
            }}
          >
            {t.next}
          </PrimaryButton>
        </div>
      </Screen>
    );
  }

  // ---------- too close to the minimum to call from a guess
  if (step === "tooClose" && species) {
    return (
      <Screen title={t.verdictTitle} large={false} leading={cancel}>
        <div className="relative mt-2 overflow-hidden rounded-[22px]">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={name(species)} className="aspect-[4/3] w-full object-cover" />
          ) : (
            <FishPhoto id={species.id} alt={name(species)} className="aspect-[4/3] w-full" />
          )}
          <div className="stamp absolute inset-x-0 bottom-0 bg-limit-fill px-5 pb-4 pt-3 text-white">
            <p className="text-[clamp(2.4rem,13vw,3.4rem)] font-bold leading-none tracking-tight">{t.measureIt}</p>
            <p className="mt-1.5 text-body">{t.tooClose}</p>
          </div>
        </div>
        <Section>
          <Row detail={t.aboutCm(Number(length))}>
            <span className="font-semibold">{name(species)}</span>
          </Row>
        </Section>
        <div className="mt-8">
          <PrimaryButton
            onClick={() => {
              track("type_length_start", { measureIt: true });
              setLength("");
              setGuess(false);
              setUnsure(false);
              setAskLength(true);
              setFocusLength(true);
              setStep("review");
            }}
          >
            {t.typeLength}
          </PrimaryButton>
        </div>
      </Screen>
    );
  }

  // ---------- verdict
  if (step === "verdict" && species && result) {
    const { v, rec, before } = result;
    return (
      <Screen title={t.verdictTitle} large={false}>
        <div className="relative mt-2 overflow-hidden rounded-[22px]">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={name(species)} className="aspect-[4/3] w-full object-cover" />
          ) : (
            <FishPhoto id={species.id} alt={name(species)} className="aspect-[4/3] w-full" />
          )}
          <div className={`stamp absolute inset-x-0 bottom-0 px-5 pb-4 pt-3 text-white ${VERDICT_BG[v]}`}>
            <p className="text-[clamp(2.4rem,13vw,3.4rem)] font-bold leading-none tracking-tight">{t[v]}</p>
            <p className="mt-1.5 text-body">{shortReason(t, species, v, before)}</p>
          </div>
        </div>

        <Section>
          <Row detail={rec.lengthCm !== null ? `${rec.lengthCm} ${t.cm}` : undefined}>
            <span className="font-semibold">{name(species)}</span>
          </Row>
        </Section>

        {/* the map question waits until the answer has been read: after "Would you have kept it?", or 2.5 s on a KEEP */}
        <LocationAsk
          ready={v === "KEEP" || answered}
          delayMs={v === "KEEP" ? 2500 : 0}
          onYes={() => shareToMap("single", [{ species: species.id, flagged: v === "RELEASE" }])}
        />

        <div className="mt-8">
          {v === "KEEP" ? (
            <>
              <PrimaryButton
                onClick={() => {
                  markKept(rec.id, true);
                  track("kept_choice", { kept: true, speciesId: species.id });
                  if (fleetId) shareFish([{ id: fleetId, kind: "action", action: "kept" }]);
                  finish();
                }}
              >
                {t.keepIt}
              </PrimaryButton>
              <TextButton
                className="mt-1 w-full"
                onClick={() => {
                  track("kept_choice", { kept: false, speciesId: species.id });
                  if (fleetId) shareFish([{ id: fleetId, kind: "action", action: "released" }]);
                  finish();
                }}
              >
                {t.releaseIt}
              </TextButton>
            </>
          ) : boat && fleetId && !answered ? (
            // on a fleet boat: the owner sees what was done with a fish that should not be kept
            <>
              <p className="text-center text-title3 font-semibold">{t.whatDid}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {(["released", "kept"] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => {
                      track("fleet_action", { verdict: v, action: a, speciesId: species.id });
                      shareFish([{ id: fleetId, kind: "action", action: a }]);
                      setAnswered(true);
                    }}
                    className={`${borderedClass} h-[52px]`}
                  >
                    {a === "released" ? t.didRelease : t.didKeep}
                  </button>
                ))}
              </div>
            </>
          ) : answered ? (
            <PrimaryButton onClick={finish}>{t.done}</PrimaryButton>
          ) : (
            <>
              <p className="text-center text-title3 font-semibold">{t.wouldYou}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {[true, false].map((yes) => (
                  <button
                    key={String(yes)}
                    type="button"
                    onClick={() => {
                      track("proof_answer", { speciesId: species.id, verdict: v, wouldHaveKept: yes });
                      setAnswered(true);
                    }}
                    className={`${borderedClass} h-[52px]`}
                  >
                    {yes ? t.yes : t.no}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </Screen>
    );
  }

  // ---------- review: the guess, editable
  const needsLength = species !== null && species.minCm !== null && !species.protected?.some((p) => !p.from);
  const canCheck = species !== null && (!needsLength || length.trim() !== "");
  const lengthLabel = unitUnclear ? t.unitUnclear : noRuler ? t.noRuler : askLength ? t.typeLength : guess ? t.guessLength : unsure ? t.checkLength : t.length;
  const planFail = failed === "allowance" || failed === "tier";
  return (
    <Screen title={t.checkAFish} large={false} leading={cancel}>
      {photo && (
        <div className="relative mt-2 overflow-hidden rounded-[22px] bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            className="w-full"
            onLoad={(e) => setAspect(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth || 1)}
          />
          {pts.length === 4 && <Marks pts={pts} />}
        </div>
      )}

      {failed && (
        <div role="alert" className="mt-4 px-4">
          <p className="text-footnote text-limit">{planFail ? t.limitBody : t.aiFail[failed]}</p>
          {!planFail && (
            <TextButton className="-ms-2" onClick={() => setStep("estimating")}>
              {t.tryAgain}
            </TextButton>
          )}
        </div>
      )}
      {planFail && <PlanSheet open={!sheetClosed} kind={failed} plan={plan} onClose={() => setSheetClosed(true)} />}

      <Section
        header={species || cands.length === 0 ? t.sectionFish : t.oneOfThese}
        footer={ai && !ai.speciesId && cands.length === 0 && !species ? t.noFishFound : undefined}
      >
        {species ? (
          <Row
            inset={84}
            leading={<FishPhoto id={species.id} alt="" thumb className="h-[42px] w-[56px] rounded-[10px]" />}
            detail={t.change}
            chevron
            onClick={() => setStep("fish")}
          >
            <span className="font-semibold">{name(species)}</span>
          </Row>
        ) : cands.length > 0 ? (
          <>
            {cands.map((c) => (
              <Row
                key={c.id}
                inset={84}
                leading={<FishPhoto id={c.id} alt="" thumb className="h-[42px] w-[56px] rounded-[10px]" />}
                onClick={() => pick(c, "candidate")}
              >
                {name(c)}
              </Row>
            ))}
            <Row tone="accent" chevron onClick={() => setStep("fish")}>
              {t.somethingElse}
            </Row>
          </>
        ) : (
          <Row tone="accent" chevron onClick={() => setStep("fish")}>
            {t.whichFish}
          </Row>
        )}
      </Section>

      <Section
        header={<span className={unsure ? "font-semibold text-limit" : ""}>{lengthLabel}</span>}
        footer={
          photo &&
          (askLength || pts.length === 4) && (
            <button type="button" onClick={() => setStep("measure")} className="-ms-1 min-h-11 px-1 text-footnote text-accent">
              {pts.length === 4 ? t.adjust : t.measureByTap}
            </button>
          )
        }
      >
        <div className="ios-row relative flex items-center justify-between gap-2 px-3 py-2" dir="ltr">
          <button type="button" onClick={() => nudge(-0.5)} aria-label="−0.5" className="flex h-11 w-11 items-center justify-center rounded-full bg-fill text-title2 text-accent active:opacity-60">
            −
          </button>
          <div className="flex items-baseline gap-1.5">
            <input
              inputMode="decimal"
              value={length}
              onChange={(e) => {
                setLength(digits(e.target.value));
                setTouched(true);
                setUnsure(false);
              }}
              placeholder="0"
              autoFocus={focusLength}
              aria-label={t.length}
              className="w-28 bg-transparent text-center text-[44px] font-semibold tabular-nums leading-[52px] outline-none placeholder:text-label3"
            />
            <span className="text-title3 text-label2">{t.cm}</span>
          </div>
          <button type="button" onClick={() => nudge(0.5)} aria-label="+0.5" className="flex h-11 w-11 items-center justify-center rounded-full bg-fill text-title2 text-accent active:opacity-60">
            +
          </button>
        </div>
      </Section>

      <div className="mt-8">
        <PrimaryButton onClick={() => species && runCheck(species)} disabled={!canCheck}>
          {t.check}
        </PrimaryButton>
      </div>
    </Screen>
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
          className={`pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white ${i < 2 ? "bg-sand" : "bg-[#1a7076]"}`}
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
        />
      ))}
    </>
  );
}

"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SPECIES, Species } from "@/data/species";
import { check, type VerdictType } from "@/lib/verdict";
import { getPhoto, keptToday, markKept, saveCheck, sendEvent, setPhoto, type CheckRecord } from "@/lib/store";
import { shortReason, VERDICT_BG } from "@/lib/reason";
import { useLang } from "@/components/useLang";
import CameraInput from "@/components/CameraInput";
import FishPhoto from "@/components/FishPhoto";
import { CameraIcon } from "@/components/icons";

type Pt = { x: number; y: number };
type Step = "start" | "measure" | "fish" | "length" | "verdict";

export default function CheckPage() {
  const { t, name } = useLang();
  const router = useRouter();
  const photo = getPhoto();
  const [step, setStep] = useState<Step>(photo ? "measure" : "start");
  const [pts, setPts] = useState<Pt[]>([]);
  const [rulerCm, setRulerCm] = useState(10);
  const [aspect, setAspect] = useState(1);
  const [species, setSpecies] = useState<Species | null>(null);
  const [length, setLength] = useState("");
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ rec: CheckRecord; v: VerdictType; before: number } | null>(null);
  const [answered, setAnswered] = useState(false);

  // a new photo taken from the nav while on this page restarts the flow
  const [lastPhoto, setLastPhoto] = useState(photo);
  if (photo !== lastPhoto) {
    setLastPhoto(photo);
    setStep(photo ? "measure" : "start");
    setPts([]);
    setSpecies(null);
    setLength("");
    setResult(null);
    setAnswered(false);
  }

  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, (a.y - b.y) * aspect);
  const measured =
    pts.length === 4 && dist(pts[0], pts[1]) > 0
      ? Math.round((dist(pts[2], pts[3]) / dist(pts[0], pts[1])) * rulerCm * 2) / 2
      : null;

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return k ? SPECIES.filter((s) => [s.local, s.ar, s.en ?? ""].some((n) => n.toLowerCase().includes(k))) : SPECIES;
  }, [q]);

  function finish() {
    setPhoto(null);
    router.push("/");
  }

  function runCheck(s: Species, lenText: string) {
    const cm = lenText.trim() === "" ? null : Number(lenText);
    const before = keptToday(s.id);
    const v = check(s, cm !== null && !Number.isNaN(cm) ? cm : null, before).type;
    const rec = saveCheck({ speciesId: s.id, lengthCm: cm, verdict: v });
    sendEvent({ kind: "check", speciesId: s.id, verdict: v });
    setResult({ rec, v, before });
    setStep("verdict");
  }

  // ---------- start (no photo yet)
  if (step === "start") {
    return (
      <div className="flex min-h-[70dvh] flex-col justify-center gap-4">
        <CameraInput ariaLabel={t.takePhoto} className="flex h-40 flex-col items-center justify-center gap-2 rounded-3xl bg-sea text-xl font-medium text-white">
          <CameraIcon />
          {t.takePhoto}
        </CameraInput>
        <button onClick={() => setStep("fish")} className="h-14 rounded-2xl border-2 border-line bg-white text-lg font-medium">
          {t.typeLength}
        </button>
      </div>
    );
  }

  // ---------- measure on the photo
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
            onLoad={(e) => setAspect(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth || 1)}
            onClick={(e) => {
              if (pts.length >= 4) return;
              const r = e.currentTarget.getBoundingClientRect();
              setPts([...pts, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }]);
            }}
          />
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {pts.length >= 2 && <line x1={pts[0].x * 100} y1={pts[0].y * 100} x2={pts[1].x * 100} y2={pts[1].y * 100} stroke="#e8d9b5" strokeWidth="0.8" />}
            {pts.length >= 4 && <line x1={pts[2].x * 100} y1={pts[2].y * 100} x2={pts[3].x * 100} y2={pts[3].y * 100} stroke="#ffffff" strokeWidth="0.8" />}
          </svg>
          {pts.map((p, i) => (
            <span
              key={i}
              className={`pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white ${i < 2 ? "bg-sand" : "bg-sea"}`}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            />
          ))}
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
          <button onClick={() => setPts(pts.slice(0, -1))} disabled={!pts.length} className="h-14 rounded-2xl border-2 border-line bg-white text-lg font-medium disabled:opacity-40">
            {t.undo}
          </button>
          <button
            onClick={() => {
              if (measured !== null) setLength(String(measured));
              setStep("fish");
            }}
            className="h-14 rounded-2xl bg-sea text-lg font-medium text-white"
          >
            {measured !== null ? t.next : t.typeLength}
          </button>
        </div>
      </div>
    );
  }

  // ---------- pick the fish
  if (step === "fish") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{t.whichFish}</h1>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchFish} className="h-12 w-full rounded-2xl border-2 border-line bg-white px-4 text-lg" />
        <ul className="grid grid-cols-2 gap-3">
          {list.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => {
                  setSpecies(s);
                  setStep("length");
                }}
                className="block w-full overflow-hidden rounded-2xl bg-white text-start"
              >
                <FishPhoto id={s.id} alt={name(s)} className="aspect-[4/3] w-full" />
                <p className="p-3 font-bold">{name(s)}</p>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // ---------- confirm length
  if (step === "length" && species) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <FishPhoto id={species.id} alt={name(species)} className="h-16 w-24 rounded-xl" />
          <p className="text-2xl font-bold">{name(species)}</p>
        </div>
        <label className="block">
          <span className="text-lg text-ink-soft">{t.length}</span>
          <div className="mt-2 flex items-baseline gap-3">
            <input
              autoFocus
              inputMode="decimal"
              value={length}
              onChange={(e) => setLength(e.target.value.replace(/[^0-9.]/g, ""))}
              className="h-20 w-40 rounded-2xl border-2 border-line bg-white text-center text-5xl font-bold"
            />
            <span className="text-2xl">{t.cm}</span>
          </div>
        </label>
        <button
          onClick={() => runCheck(species, length)}
          disabled={species.minCm !== null && species.protected === undefined && length.trim() === ""}
          className="h-16 w-full rounded-2xl bg-sea text-xl font-bold text-white disabled:opacity-40"
        >
          {t.check}
        </button>
      </div>
    );
  }

  // ---------- verdict
  if (step === "verdict" && species && result) {
    const { v, rec, before } = result;
    const len = rec.lengthCm;
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-3xl">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={name(species)} className="aspect-[4/3] w-full object-cover" />
          ) : (
            <FishPhoto id={species.id} alt={name(species)} className="aspect-[4/3] w-full" />
          )}
          <div className={`stamp absolute inset-x-0 bottom-0 px-5 py-4 text-white ${VERDICT_BG[v]}`}>
            <p className="text-[clamp(2.4rem,13vw,3.6rem)] font-bold leading-none">{t[v]}</p>
            <p className="mt-2 text-lg">{shortReason(t, species, v, before)}</p>
          </div>
        </div>
        <div className="flex items-baseline justify-between">
          <p className="text-2xl font-bold">{name(species)}</p>
          {len !== null && (
            <p className="text-2xl">
              {len} {t.cm}
            </p>
          )}
        </div>

        {v === "KEEP" ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                markKept(rec.id, true);
                finish();
              }}
              className="h-16 rounded-2xl bg-keep text-lg font-bold text-white"
            >
              {t.keepIt}
            </button>
            <button onClick={finish} className="h-16 rounded-2xl border-2 border-line bg-white text-lg font-medium">
              {t.releaseIt}
            </button>
          </div>
        ) : answered ? (
          <button onClick={finish} className="h-16 w-full rounded-2xl bg-ink text-lg font-bold text-white">
            {t.thanks}
          </button>
        ) : (
          <div className="rounded-3xl bg-white p-5">
            <p className="text-center text-xl font-bold">{t.wouldYou}</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[true, false].map((yes) => (
                <button
                  key={String(yes)}
                  onClick={() => {
                    sendEvent({ kind: "answer", speciesId: species.id, verdict: v, wouldHaveKept: yes });
                    setAnswered(true);
                  }}
                  className="h-14 rounded-2xl border-2 border-line text-lg font-bold"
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

  return null;
}

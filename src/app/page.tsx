"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SPECIES, Species, displayName } from "@/data/species";
import { check, Verdict } from "@/lib/verdict";
import { addAnswer, getConsent, getTrip, keepFish, setConsent } from "@/lib/store";
import PhotoMeasure from "@/components/PhotoMeasure";
import SourceLine from "@/components/SourceLine";
import Consent from "@/components/Consent";

const COLORS: Record<Verdict["type"], string> = {
  KEEP: "bg-emerald-600",
  RELEASE: "bg-red-600",
  CLOSED: "bg-orange-600",
  PROTECTED: "bg-red-700",
  LIMIT: "bg-orange-600",
};

export default function CheckPage() {
  const [query, setQuery] = useState("");
  const [species, setSpecies] = useState<Species | null>(null);
  const [length, setLength] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [answered, setAnswered] = useState(false);
  const [kept, setKept] = useState(false);
  const [consent, setConsentState] = useState<boolean | null>(null);
  const [askConsentFor, setAskConsentFor] = useState<null | "keep" | "answer">(null);
  const [pendingAnswer, setPendingAnswer] = useState<boolean | null>(null);

  useEffect(() => setConsentState(getConsent()), []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SPECIES;
    return SPECIES.filter((s) =>
      [s.local, s.ar, s.en ?? "", s.latin ?? ""].some((n) => n.toLowerCase().includes(q)),
    );
  }, [query]);

  const onLength = useCallback((cm: number) => setLength(String(cm)), []);

  function runCheck() {
    if (!species) return;
    const cm = length.trim() === "" ? null : Number(length);
    const keptToday = getTrip().kept[species.id] ?? 0;
    const v = check(species, cm !== null && !Number.isNaN(cm) ? cm : null, keptToday);
    setVerdict(v);
    // anonymous check counter — only after the user has agreed
    if (consent === true) send({ kind: "check", speciesId: species.id, verdict: v.type });
    setAnswered(false);
    setKept(false);
  }

  function reset() {
    setSpecies(null);
    setLength("");
    setVerdict(null);
    setQuery("");
  }

  function doKeep() {
    if (!species) return;
    keepFish(species.id);
    setKept(true);
  }

  function doAnswer(yes: boolean) {
    if (!species || !verdict) return;
    addAnswer({ speciesId: species.id, verdict: verdict.type, wouldHaveKept: yes });
    send({ kind: "answer", speciesId: species.id, verdict: verdict.type, wouldHaveKept: yes });
    setAnswered(true);
  }

  function withConsent(kind: "keep" | "answer", run: () => void) {
    if (consent === true) return run();
    setAskConsentFor(kind);
  }

  if (askConsentFor) {
    return (
      <Consent
        onAnswer={(yes) => {
          setConsent(yes);
          setConsentState(yes);
          const kind = askConsentFor;
          setAskConsentFor(null);
          if (!yes) return;
          if (kind === "keep") doKeep();
          if (kind === "answer" && pendingAnswer !== null) doAnswer(pendingAnswer);
        }}
      />
    );
  }

  if (verdict && species) {
    const unverifiedName = species.nameMatch === "order" || species.nameMatch === "none";
    return (
      <div className="space-y-4">
        <div className={`rounded-2xl p-5 text-white ${COLORS[verdict.type]}`}>
          <p className="text-sm opacity-90">{displayName(species)} · {species.ar}</p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight">{verdict.headline}</p>
          <p lang="ar" dir="rtl" className="text-lg">{verdict.headlineAr}</p>
          <p className="mt-2">{verdict.why}</p>
        </div>

        <section className="space-y-2">
          <h2 className="font-semibold">Why — the rules</h2>
          <ul className="space-y-2">
            {verdict.rules.map((r, i) => (
              <li key={i} className="rounded-lg border p-3 text-sm">
                <p>{r.text}</p>
                <SourceLine id={r.source} />
              </li>
            ))}
          </ul>
          {verdict.notes.map((n, i) => (
            <p key={i} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{n}</p>
          ))}
          {unverifiedName && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Unverified — check EAD: the match between this Arabic name and the English name on EAD&apos;s list is our reading, not stated by EAD.
            </p>
          )}
        </section>

        {verdict.type === "KEEP" && (
          <div>
            {kept ? (
              <p className="text-sm text-emerald-800">Added to today&apos;s trip. <Link href="/trip" className="underline">See trip</Link></p>
            ) : (
              <button onClick={() => withConsent("keep", doKeep)} className="w-full rounded-xl bg-sky-800 py-3 font-semibold text-white">
                I&apos;m keeping it — add to trip log
              </button>
            )}
          </div>
        )}

        {verdict.type !== "KEEP" && (
          <div className="rounded-xl border p-4">
            {answered ? (
              <p className="text-sm">Thank you. Your answer is anonymous.</p>
            ) : (
              <>
                <p className="font-medium">Would you have kept this fish if you hadn&apos;t checked?</p>
                <p lang="ar" dir="rtl" className="text-sm text-neutral-600">هل كنت ستحتفظ بهذه السمكة لو لم تتحقق؟</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {[true, false].map((yes) => (
                    <button
                      key={String(yes)}
                      onClick={() => { setPendingAnswer(yes); withConsent("answer", () => doAnswer(yes)); }}
                      className="rounded-lg border py-2 font-semibold"
                    >
                      {yes ? "Yes" : "No"}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-neutral-500">Anonymous: we store only the species, the verdict and yes/no.</p>
              </>
            )}
          </div>
        )}

        <button onClick={reset} className="w-full rounded-xl border py-3 font-semibold">Check another fish</button>
        <Disclaimer />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section>
        <h2 className="font-semibold">1. Photo next to a ruler <span className="font-normal text-neutral-500">(optional)</span></h2>
        <p lang="ar" dir="rtl" className="text-sm text-neutral-600">صورة السمكة بجانب مسطرة</p>
        <div className="mt-2"><PhotoMeasure onLength={onLength} /></div>
      </section>

      <section>
        <h2 className="font-semibold">2. Which fish?</h2>
        <p lang="ar" dir="rtl" className="text-sm text-neutral-600">ما نوع السمكة؟</p>
        {species ? (
          <div className="mt-2 flex items-center justify-between rounded-lg border p-3">
            <span>{displayName(species)} <span lang="ar">· {species.ar}</span></span>
            <button className="text-sm underline" onClick={() => setSpecies(null)}>Change</button>
          </div>
        ) : (
          <>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search: hamour, شعري, kingfish…"
              className="mt-2 w-full rounded-lg border px-3 py-2"
            />
            <ul className="mt-2 max-h-64 divide-y overflow-y-auto rounded-lg border">
              {matches.map((s) => (
                <li key={s.id}>
                  <button className="flex w-full justify-between px-3 py-2 text-left" onClick={() => setSpecies(s)}>
                    <span>{s.local}{s.en && <span className="text-neutral-500"> · {s.en}</span>}</span>
                    <span lang="ar" dir="rtl">{s.ar}</span>
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="px-3 py-2 text-sm text-neutral-500">Not in our table yet. Check EAD before keeping it.</li>}
            </ul>
          </>
        )}
      </section>

      <section>
        <h2 className="font-semibold">3. Length (nose to tail tip)</h2>
        <p lang="ar" dir="rtl" className="text-sm text-neutral-600">الطول الكلي بالسنتيمتر</p>
        <div className="mt-2 flex items-center gap-2">
          <input
            inputMode="decimal"
            value={length}
            onChange={(e) => setLength(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder="e.g. 38"
            className="w-32 rounded-lg border px-3 py-2 text-lg"
          />
          <span>cm</span>
        </div>
      </section>

      <button
        disabled={!species}
        onClick={runCheck}
        className="w-full rounded-xl bg-sky-800 py-4 text-lg font-bold text-white disabled:opacity-40"
      >
        Check · افحص
      </button>
      <Disclaimer />
    </div>
  );
}

function send(event: { kind: "check" | "answer"; speciesId: string; verdict: string; wouldHaveKept?: boolean }) {
  fetch("/api/event", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(event),
    keepalive: true,
  }).catch(() => {});
}

function Disclaimer() {
  return (
    <p className="text-xs text-neutral-500">
      Catch Check is guidance, not legal advice. Rules change — EAD&apos;s current rules always win.
    </p>
  );
}

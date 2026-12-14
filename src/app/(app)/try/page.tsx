"use client";

import { useEffect, useState } from "react";
import credits from "@/data/photo-credits.json";
import { findSpecies } from "@/data/species";
import { setScreen, track } from "@/lib/track";
import { useLang } from "@/components/useLang";

type Credit = { author: string; license: string };
const CREDITS = credits as Record<string, Credit>;

// Whole fish out of the water, one fish per photo, and no ruler or scale bar in the picture
// (a printed scale would compete with the tester's own ruler).
const TRY_FISH = [
  "hamour",
  "kanaad",
  "faskar",
  "bisar",
  "dhila",
  "dorado",
  "kawakawa",
  "yanam",
  "kofer",
  "parrotfish",
  "jash-zarya",
  "jash-sal",
  "great-barracuda",
  "shark",
].filter((id) => CREDITS[id]);

const SIZES = [40, 50, 60, 70, 80, 90, 100];

const TEXT = {
  en: {
    next: "Next fish",
    bigger: "Bigger",
    smaller: "Smaller",
    full: "Full screen",
    photo: "Photo",
  },
  ar: {
    next: "السمكة التالية",
    bigger: "أكبر",
    smaller: "أصغر",
    full: "ملء الشاشة",
    photo: "صورة",
  },
};

/**
 * /try: a fish photo on a plain background, for testers who have no fish.
 * They hold a ruler against the laptop screen and photograph both with the app.
 * Open to everyone, no sign-up. Logged as the "try" screen.
 */
export default function TryPage() {
  const { lang, name } = useLang();
  const tx = TEXT[lang];
  const [i, setI] = useState(-1);
  const [size, setSize] = useState(SIZES.length - 2);

  useEffect(() => {
    setScreen("try");
    setI(Math.floor(Math.random() * TRY_FISH.length));
  }, []);

  if (i < 0) return <div className="fixed inset-0 bg-white" />;
  const id = TRY_FISH[i];
  const sp = findSpecies(id);
  const c = CREDITS[id];

  const next = () => {
    const n = (i + 1) % TRY_FISH.length;
    setI(n);
    track("try_next", { fish: TRY_FISH[n] });
  };
  const resize = (d: number) => {
    const s = Math.min(SIZES.length - 1, Math.max(0, size + d));
    setSize(s);
    track("try_size", { fish: id, size: SIZES[s] });
  };
  const full = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const btn =
    "h-11 rounded-xl border border-line bg-white px-4 text-base font-medium text-ink disabled:opacity-40";
  return (
    <div className="fixed inset-0 flex flex-col bg-white">
      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={id}
          src={`/fish/${id}.jpg`}
          alt={sp ? name(sp) : id}
          className="object-contain"
          style={{ maxWidth: `${SIZES[size]}%`, maxHeight: `${SIZES[size]}%` }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-3">
        <p className="me-auto text-xs text-ink-soft">
          {sp ? `${name(sp)}. ` : ""}
          {tx.photo}: {c.author}, {c.license}
        </p>
        <button
          className={btn}
          onClick={() => resize(-1)}
          disabled={size === 0}
        >
          {tx.smaller}
        </button>
        <button
          className={btn}
          onClick={() => resize(1)}
          disabled={size === SIZES.length - 1}
        >
          {tx.bigger}
        </button>
        <button className={btn} onClick={full}>
          {tx.full}
        </button>
        <button
          className="h-11 rounded-xl bg-sea px-5 text-base font-medium text-white"
          onClick={next}
        >
          {tx.next}
        </button>
      </div>
    </div>
  );
}

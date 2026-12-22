"use client";

// Asked once, after a check: share an approximate location for the catch map? Off unless the person says yes.
import { useState } from "react";
import { getLocShare, setLocShare } from "@/lib/location";
import { track } from "@/lib/track";
import { useLang } from "./useLang";

export default function LocationAsk({ onYes }: { onYes: () => void }) {
  const { t } = useLang();
  const [asked, setAsked] = useState(getLocShare() !== null);
  if (asked) return null;
  const answer = (yes: boolean) => {
    setLocShare(yes);
    track("map_consent", { value: yes, where: "after check" });
    setAsked(true);
    if (yes) onYes();
  };
  return (
    <div className="space-y-3 rounded-2xl border-2 border-line bg-white p-4">
      <p className="font-bold">{t.locAsk}</p>
      <p className="text-sm text-ink-soft">{t.locAskHint}</p>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => answer(true)} className="h-12 rounded-xl bg-sea font-bold text-white">
          {t.locYes}
        </button>
        <button onClick={() => answer(false)} className="h-12 rounded-xl border-2 border-line font-medium">
          {t.locNo}
        </button>
      </div>
    </div>
  );
}

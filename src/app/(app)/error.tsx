"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/track";
import { useLang } from "@/components/useLang";

/** Shown when a screen crashes; the crash is reported with the actions that led to it. */
export default function ScreenError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLang();
  useEffect(() => {
    reportError("render", error, { digest: error.digest ?? null });
  }, [error]);
  return (
    <div className="flex min-h-[60dvh] flex-col justify-center gap-4 text-center">
      <p className="text-2xl font-bold">{t.crashTitle}</p>
      <p className="text-ink-soft">{t.crashBody}</p>
      <button
        onClick={reset}
        className="h-14 rounded-2xl bg-sea text-lg font-bold text-white"
      >
        {t.tryAgain}
      </button>
    </div>
  );
}

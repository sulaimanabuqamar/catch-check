"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/track";
import { useLang } from "@/components/useLang";
import { PrimaryButton } from "@/components/ios";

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
    <div className="flex min-h-[70dvh] flex-col justify-center px-4 pt-[env(safe-area-inset-top)] text-center">
      <p className="text-title2 font-bold">{t.crashTitle}</p>
      <p className="mt-2 text-body text-label2">{t.crashBody}</p>
      <div className="mt-8">
        <PrimaryButton onClick={reset}>{t.tryAgain}</PrimaryButton>
      </div>
    </div>
  );
}

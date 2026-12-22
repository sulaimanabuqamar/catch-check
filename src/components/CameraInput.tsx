"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { setPhoto } from "@/lib/store";
import { addPending } from "@/lib/pending";
import { track } from "@/lib/track";

// When the camera opens, its time is kept here until a photo arrives or the camera is closed,
// so a page reload while the camera was open (iOS can drop the page) can still be counted.
const KEY = "cc_camera_open";

/** Wraps any content in a label that opens the phone camera and goes to the check screen (or `to`). */
export default function CameraInput({
  children,
  className,
  ariaLabel,
  to = "/check",
  library = false,
}: {
  children: React.ReactNode;
  className?: string;
  ariaLabel: string;
  /** the screen the photo goes to: the single-fish check, or /batch for a whole catch */
  to?: string;
  /** opens the photo library instead of the camera; the check is marked as an upload */
  library?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const openedAt = useRef<number | null>(null);

  // Ends one camera visit and records how it ended. Only the first ending counts.
  const end = (name: string, details: Record<string, unknown> = {}) => {
    if (openedAt.current === null) return false;
    const ms = Date.now() - openedAt.current;
    openedAt.current = null;
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
    track(name, { from: ariaLabel, ms, ...details });
    return true;
  };

  useEffect(() => {
    // The page loaded while a camera visit was still open: the photo never reached the app.
    try {
      const t = Number(sessionStorage.getItem(KEY));
      if (t) {
        sessionStorage.removeItem(KEY);
        if (Date.now() - t < 10 * 60 * 1000)
          track("camera_reload", { from: ariaLabel, ms: Date.now() - t });
      }
    } catch {}

    const el = input.current;
    // The camera or picker was closed without a photo (Safari 16.4+, Chrome 113+).
    const onCancel = () => end("camera_cancel", { how: "cancel event" });
    el?.addEventListener("cancel", onCancel);
    // Older browsers send no cancel event: when the page is back in view and no photo has
    // arrived a few seconds later, count it as closed without a photo.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onBack = () => {
      if (document.visibilityState !== "visible" || openedAt.current === null)
        return;
      clearTimeout(timer);
      timer = setTimeout(
        () => end("camera_cancel", { how: "no photo after return" }),
        4000,
      );
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("focus", onBack);
    return () => {
      el?.removeEventListener("cancel", onCancel);
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("focus", onBack);
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <label
      className={`cursor-pointer ${className ?? ""}`}
      aria-label={ariaLabel}
      onClick={(e) => {
        if ((e.target as HTMLElement).tagName === "INPUT") return;
        openedAt.current = Date.now();
        try {
          sessionStorage.setItem(KEY, String(openedAt.current));
        } catch {}
        track(library ? "library_open" : "camera_open", { from: ariaLabel });
      }}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture={library ? undefined : "environment"}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) {
            end("camera_cancel", { how: "empty change" });
            return;
          }
          const details = {
            bytes: f.size,
            type: f.type || null,
            from: ariaLabel,
            source: library ? "library" : "camera",
          };
          if (!end("photo_taken", details)) track("photo_taken", details);
          setPhoto(f, library);
          e.target.value = "";
          // no signal: keep the photo on the phone first, so it survives the page reloading or the app closing
          if (to === "/check" && typeof navigator !== "undefined" && navigator.onLine === false) {
            addPending(f, library)
              .then((id) => router.push(`/check?pending=${id}`))
              .catch(() => router.push(to));
            return;
          }
          router.push(to);
        }}
      />
      {children}
    </label>
  );
}

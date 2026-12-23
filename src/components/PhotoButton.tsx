"use client";

// The one button for a photo. It opens a menu from the bottom: Take a photo, Choose from your photos, Cancel.
// The two file inputs live here, outside the menu, so the photo still arrives after the menu has closed.
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setPhoto } from "@/lib/store";
import { addPending } from "@/lib/pending";
import { track } from "@/lib/track";
import { useLang } from "./useLang";
import { Menu, menuItemClass } from "./ios";

// When the camera opens, its time is kept here until a photo arrives or the camera is closed,
// so a page reload while the camera was open (iOS can drop the page) can still be counted.
const KEY = "cc_camera_open";

export default function PhotoButton({
  children,
  className,
  label,
  to = "/check",
}: {
  children: React.ReactNode;
  className?: string;
  /** the button's name, also logged with its events */
  label: string;
  /** the screen the photo goes to: the single-fish check, or /batch for a whole catch */
  to?: string;
}) {
  const { t } = useLang();
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const inputs = useRef<HTMLSpanElement>(null);
  const openedAt = useRef<number | null>(null);

  // Ends one camera visit and records how it ended. Only the first ending counts.
  const end = (name: string, details: Record<string, unknown> = {}) => {
    if (openedAt.current === null) return false;
    const ms = Date.now() - openedAt.current;
    openedAt.current = null;
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
    track(name, { from: label, ms, ...details });
    return true;
  };

  useEffect(() => {
    // The page loaded while a camera visit was still open: the photo never reached the app.
    try {
      const at = Number(sessionStorage.getItem(KEY));
      if (at) {
        sessionStorage.removeItem(KEY);
        if (Date.now() - at < 10 * 60 * 1000) track("camera_reload", { from: label, ms: Date.now() - at });
      }
    } catch {}

    const box = inputs.current;
    // The camera or picker was closed without a photo (Safari 16.4+, Chrome 113+). "cancel" does not bubble everywhere.
    const onCancel = () => end("camera_cancel", { how: "cancel event" });
    const both = [...(box?.querySelectorAll("input") ?? [])];
    both.forEach((el) => el.addEventListener("cancel", onCancel));
    // Older browsers send no cancel event: when the page is back in view and no photo has
    // arrived a few seconds later, count it as closed without a photo.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onBack = () => {
      if (document.visibilityState !== "visible" || openedAt.current === null) return;
      clearTimeout(timer);
      timer = setTimeout(() => end("camera_cancel", { how: "no photo after return" }), 4000);
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("focus", onBack);
    return () => {
      both.forEach((el) => el.removeEventListener("cancel", onCancel));
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("focus", onBack);
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // have the next screen ready, so a photo is never lost to a page load on a weak signal
  useEffect(() => router.prefetch(to), [router, to]);

  const picked = (e: React.ChangeEvent<HTMLInputElement>, library: boolean) => {
    const f = e.target.files?.[0];
    if (!f) {
      end("camera_cancel", { how: "empty change" });
      return;
    }
    const details = { bytes: f.size, type: f.type || null, from: label, source: library ? "library" : "camera" };
    if (!end("photo_taken", details)) track("photo_taken", details);
    setOpen(false);
    setPhoto(f, library);
    e.target.value = "";
    // no signal: keep the photo on the phone first, so it survives the page reloading or the app closing
    if (to === "/check" && typeof navigator !== "undefined" && navigator.onLine === false) {
      addPending(f, library)
        .then((pid) => router.push(`/check?pending=${pid}`))
        .catch(() => router.push(to));
      return;
    }
    router.push(to);
  };

  // A label opens its input by the browser itself, which every iPhone allows. The menu closes a moment later:
  // removing the label during the tap could stop the camera from opening.
  const choice = (library: boolean, text: string) => (
    <label
      htmlFor={`${id}-${library ? "library" : "camera"}`}
      role="button"
      tabIndex={0}
      className={menuItemClass}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
      onClick={() => {
        openedAt.current = Date.now();
        try {
          sessionStorage.setItem(KEY, String(openedAt.current));
        } catch {}
        track(library ? "library_open" : "camera_open", { from: label });
        setTimeout(() => setOpen(false), 350);
      }}
    >
      {text}
    </label>
  );

  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
      </button>
      <span ref={inputs} className="sr-only" aria-hidden>
        <input id={`${id}-camera`} data-photo="camera" type="file" accept="image/*" capture="environment" tabIndex={-1} onChange={(e) => picked(e, false)} />
        <input id={`${id}-library`} data-photo="library" type="file" accept="image/*" tabIndex={-1} onChange={(e) => picked(e, true)} />
      </span>
      <Menu open={open} onClose={() => setOpen(false)} label={label} cancel={t.cancel}>
        {choice(false, t.takePhoto)}
        {choice(true, t.choosePhoto)}
      </Menu>
    </>
  );
}

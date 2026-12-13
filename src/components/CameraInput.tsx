"use client";

import { useRouter } from "next/navigation";
import { setPhoto } from "@/lib/store";
import { track } from "@/lib/track";

/** Wraps any content in a label that opens the phone camera and goes to the check screen. */
export default function CameraInput({
  children,
  className,
  ariaLabel,
}: {
  children: React.ReactNode;
  className?: string;
  ariaLabel: string;
}) {
  const router = useRouter();
  return (
    <label
      className={`cursor-pointer ${className ?? ""}`}
      aria-label={ariaLabel}
      onClick={(e) => {
        if ((e.target as HTMLElement).tagName !== "INPUT")
          track("camera_open", { from: ariaLabel });
      }}
    >
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          track("photo_taken", {
            bytes: f.size,
            type: f.type || null,
            from: ariaLabel,
          });
          setPhoto(f);
          e.target.value = "";
          router.push("/check");
        }}
      />
      {children}
    </label>
  );
}

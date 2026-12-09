"use client";

import { useRouter } from "next/navigation";
import { setPhoto } from "@/lib/store";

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
    <label className={`cursor-pointer ${className ?? ""}`} aria-label={ariaLabel}>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setPhoto(f);
          e.target.value = "";
          router.push("/check");
        }}
      />
      {children}
    </label>
  );
}

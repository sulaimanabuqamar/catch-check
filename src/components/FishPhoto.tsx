"use client";

import { useState } from "react";
import credits from "@/data/photo-credits.json";

const HAS: Record<string, unknown> = credits;

/** Species photo from /public/fish, or a plain silhouette when we have no licensed photo. */
export default function FishPhoto({ id, className, alt }: { id: string; className?: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!HAS[id] || broken) {
    return (
      <div className={`flex items-center justify-center bg-line/60 text-ink-soft/25 ${className ?? ""}`} role="img" aria-label={alt}>
        <svg viewBox="0 0 64 32" className="w-1/2" fill="currentColor" aria-hidden>
          <path d="M2 16C10 4 30 2 44 11l14-8v26l-14-8C30 30 10 28 2 16Z" />
        </svg>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/fish/${id}.jpg`} alt={alt} loading="lazy" onError={() => setBroken(true)} className={`object-cover ${className ?? ""}`} />
  );
}

// Shrinks the photo on the phone to the size Claude reads, and asks /api/estimate for the
// fish and its length.
import { claudeSize } from "./resize";

type Pt = { x: number; y: number }; // fractions of the photo's width / height
export type Guess = {
  speciesId: string | null;
  candidates: string[]; // other fish it could be, most likely first
  confident: boolean;
  lengthCm: number | null;
  unsure: boolean;
  ruler: boolean;
  points: { a: Pt; b: Pt; snout: Pt; tail: Pt; rulerCm: number } | null;
};

async function toJpeg(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const [w, h] = claudeSize(img.naturalWidth, img.naturalHeight);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(img, 0, 0, w, h);
  return {
    image: c.toDataURL("image/jpeg", 0.88).split(",")[1],
    width: w,
    height: h,
  };
}

/** Returns null when the guess isn't available (no key, offline, error) — the app then asks the angler. */
export async function estimate(photoUrl: string): Promise<Guess | null> {
  try {
    const res = await fetch("/api/estimate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(await toJpeg(photoUrl)),
    });
    if (!res.ok) return null;
    const d = await res.json();
    if (!d.ok) return null;
    return {
      speciesId: d.speciesId,
      candidates: Array.isArray(d.candidates) ? d.candidates : [],
      confident: d.speciesConfidence !== "low",
      lengthCm: d.lengthCm,
      unsure: Boolean(d.unsure),
      ruler: d.rulerVisible,
      points: d.points,
    };
  } catch {
    return null;
  }
}

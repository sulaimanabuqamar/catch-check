// Shrinks the photo on the phone and asks /api/estimate for the fish and its length.
export type Guess = { speciesId: string | null; confident: boolean; lengthCm: number | null; ruler: boolean };

async function toJpegBase64(url: string, maxEdge = 1568): Promise<string> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}

/** Returns null when the guess isn't available (no key, offline, error) — the app then asks the angler. */
export async function estimate(photoUrl: string): Promise<Guess | null> {
  try {
    const image = await toJpegBase64(photoUrl);
    const res = await fetch("/api/estimate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ image }),
    });
    if (!res.ok) return null;
    const d = await res.json();
    if (!d.ok) return null;
    return {
      speciesId: d.speciesId,
      confident: d.speciesConfidence !== "low",
      lengthCm: d.lengthCm,
      ruler: d.rulerVisible,
    };
  } catch {
    return null;
  }
}

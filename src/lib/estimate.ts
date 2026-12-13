// Shrinks the photo on the phone to the size Claude reads, and asks /api/estimate for the
// fish and its length.
import { claudeSize } from "./resize";
import { apiCall, idHeaders, reportError, track } from "./track";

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
  const t0 = performance.now();
  let sentBytes = 0;
  try {
    const body = await toJpeg(photoUrl);
    sentBytes = Math.round(body.image.length * 0.75);
    const res = await apiCall("/api/estimate", {
      method: "POST",
      headers: { "content-type": "application/json", ...idHeaders() },
      body: JSON.stringify(body),
    });
    const ms = Math.round(performance.now() - t0);
    if (!res.ok) {
      reportError("ai", new Error(`AI request failed (${res.status})`), {
        endpoint: "/api/estimate",
        status: res.status,
        ms,
        sentBytes,
      });
      track("ai_result", { ok: false, status: res.status, ms, sentBytes });
      return null;
    }
    const d = await res.json();
    if (!d.ok) {
      reportError(
        "ai",
        new Error(`AI returned no result (${d.reason ?? "unknown"})`),
        { endpoint: "/api/estimate", ms, sentBytes },
      );
      track("ai_result", { ok: false, ms, sentBytes });
      return null;
    }
    track("ai_result", {
      ok: true,
      ms,
      sentBytes,
      w: body.width,
      h: body.height,
      speciesId: d.speciesId,
      confidence: d.speciesConfidence,
      candidates: Array.isArray(d.candidates) ? d.candidates.length : 0,
      lengthCm: d.lengthCm,
      unsure: Boolean(d.unsure),
      ruler: d.rulerVisible,
    });
    return {
      speciesId: d.speciesId,
      candidates: Array.isArray(d.candidates) ? d.candidates : [],
      confident: d.speciesConfidence !== "low",
      lengthCm: d.lengthCm,
      unsure: Boolean(d.unsure),
      ruler: d.rulerVisible,
      points: d.points,
    };
  } catch (e) {
    reportError("ai", e, {
      endpoint: "/api/estimate",
      ms: Math.round(performance.now() - t0),
      sentBytes,
    });
    track("ai_result", {
      ok: false,
      ms: Math.round(performance.now() - t0),
      sentBytes,
      offline: !navigator.onLine,
    });
    return null;
  }
}

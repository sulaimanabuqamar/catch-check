// Shrinks the photo on the phone to the size Claude reads, and asks /api/estimate for the
// fish and its length. The request gives up after TIMEOUT_MS, so a stalled connection never
// leaves the screen on "Measuring" for ever; the check screen then says why and offers Try again.
import { PipeHttpError, keepLast, pipeB, runPipeline } from "./pipeline";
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
  points: { a: Pt; b: Pt; snout: Pt; tail: Pt; rulerCm: number; /** the numbers on the tape at a and b */ aCm?: number; bCm?: number } | null;
  /** a toy or model fish: no name, the 3 closest fish are the candidates and the person picks */
  toy?: boolean;
  /** the tape has inches and centimetres and the AI could not tell which edge it read: ask for the length */
  unitUnclear?: boolean;
  /** set when the photo was kept for training (the person turned photo sharing on) */
  trainId: string | null;
};

/** Why there is no AI reading: no connection, too slow, the server or AI failed, or the photo would not open. */
export type EstimateFail = "offline" | "slow" | "server" | "photo" | "allowance" | "tier";
export const TIMEOUT_MS = 25000;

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

/** Returns the guess, or why there is none — the app then says so and asks the angler. */
export async function estimate(
  photoUrl: string,
  upload = false,
): Promise<Guess | { fail: EstimateFail }> {
  const t0 = performance.now();
  let sentBytes = 0;
  let stage: "photo" | "request" = "photo";
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, TIMEOUT_MS);
  try {
    // the cheaper pipeline (free fish detector + cut-out fish); falls back to the full photo
    if (pipeB()) {
      try {
        const r = await runPipeline(photoUrl, "single", ctrl.signal, upload);
        if (r && r.fish[0]) {
          const f = r.fish[0];
          const ms = Math.round(performance.now() - t0);
          track("ai_result", {
            ok: true, ms, sentBytes: r.sentBytes, pipe: "b", upload,
            speciesId: f.speciesId, confidence: f.confidence, candidates: f.candidates.length,
            lengthCm: f.lengthCm, unsure: f.unsure, ruler: r.rulerVisible,
          });
          keepLast({ pipe: "b", ...r });
          return {
            speciesId: f.speciesId,
            candidates: f.candidates,
            confident: f.confidence !== "low",
            lengthCm: f.lengthCm,
            unsure: f.unsure,
            ruler: r.rulerVisible,
            points: r.scale && f.snout && f.tail && f.method === "points" ? { a: r.scale.a, b: r.scale.b, snout: f.snout, tail: f.tail, rulerCm: r.scale.cm } : null,
            trainId: r.trainId,
          };
        }
      } catch (e) {
        if (e instanceof PipeHttpError && e.status === 402) {
          track("ai_result", { ok: false, fail: "allowance", reason: e.reason, pipe: "b" });
          return { fail: e.reason === "tier" ? "tier" : "allowance" };
        }
        if (ctrl.signal.aborted) throw e;
        reportError("ai", e, { endpoint: "/api/fish", pipe: "b" });
      }
    }
    const body = { ...(await toJpeg(photoUrl)), upload };
    sentBytes = Math.round(body.image.length * 0.75);
    stage = "request";
    const res = await apiCall("/api/estimate", {
      method: "POST",
      headers: { "content-type": "application/json", ...idHeaders() },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const ms = Math.round(performance.now() - t0);
    if (res.status === 402) {
      // no photos left on this month's plan
      const r = await res.json().catch(() => ({}));
      track("ai_result", { ok: false, ms, fail: "allowance", reason: r.reason });
      return { fail: r.reason === "tier" ? "tier" : "allowance" };
    }
    if (!res.ok) {
      reportError("ai", new Error(`AI request failed (${res.status})`), {
        endpoint: "/api/estimate",
        status: res.status,
        ms,
        sentBytes,
      });
      track("ai_result", { ok: false, status: res.status, ms, sentBytes, fail: "server" });
      return { fail: "server" };
    }
    const d = await res.json();
    if (!d.ok) {
      reportError(
        "ai",
        new Error(`AI returned no result (${d.reason ?? "unknown"})`),
        { endpoint: "/api/estimate", ms, sentBytes },
      );
      track("ai_result", { ok: false, ms, sentBytes, fail: "server" });
      return { fail: "server" };
    }
    keepLast({ pipe: "a", ...d });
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
      unitUnclear: d.unitUnclear === true,
      toy: d.toy === true,
    });
    return {
      speciesId: d.speciesId,
      candidates: Array.isArray(d.candidates) ? d.candidates : [],
      confident: d.speciesConfidence !== "low",
      lengthCm: d.lengthCm,
      unsure: Boolean(d.unsure),
      ruler: d.rulerVisible,
      points: d.points,
      toy: d.toy === true,
      unitUnclear: d.unitUnclear === true,
      trainId: typeof d.trainId === "string" ? d.trainId : null,
    };
  } catch (e) {
    const fail: EstimateFail =
      stage === "photo" ? "photo" : timedOut ? "slow" : "offline";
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
      fail,
    });
    return { fail };
  } finally {
    clearTimeout(timer);
  }
}

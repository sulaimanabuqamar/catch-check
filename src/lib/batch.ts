// Batch check: shrinks the photo to the size Claude reads and asks /api/batch for every fish in it.
// Gives up after BATCH_TIMEOUT_MS so the screen never hangs; the batch screen then says why.
import { claudeSize } from "./resize";
import { apiCall, idHeaders, reportError, track } from "./track";
import type { EstimateFail } from "./estimate";

export type BatchFish = {
  speciesId: string | null;
  candidates: string[];
  confidence: "high" | "medium" | "low";
  box: { x0: number; y0: number; x1: number; y1: number }; // fractions of the photo
  lengthCm: number | null;
  method: "points" | "estimate" | null;
  unsure: boolean;
};
export type BatchResult = { rulerVisible: boolean; rulerOk: boolean; fish: BatchFish[] };
export const BATCH_TIMEOUT_MS = 28000;

async function toJpeg(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const [w, h] = claudeSize(img.naturalWidth, img.naturalHeight);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(img, 0, 0, w, h);
  return { image: c.toDataURL("image/jpeg", 0.88).split(",")[1], width: w, height: h };
}

export async function batchCheck(photoUrl: string): Promise<BatchResult | { fail: EstimateFail }> {
  const t0 = performance.now();
  let stage: "photo" | "request" = "photo";
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, BATCH_TIMEOUT_MS);
  try {
    const body = await toJpeg(photoUrl);
    stage = "request";
    const res = await apiCall("/api/batch", {
      method: "POST",
      headers: { "content-type": "application/json", ...idHeaders() },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const ms = Math.round(performance.now() - t0);
    const d = res.ok ? await res.json() : null;
    if (!d?.ok) {
      reportError("ai", new Error(`Batch request failed (${res.status})`), { endpoint: "/api/batch", status: res.status, ms });
      track("batch_result", { ok: false, status: res.status, ms, fail: "server" });
      return { fail: "server" };
    }
    track("batch_result", { ok: true, ms, fish: d.fish.length, ruler: d.rulerVisible, rulerOk: d.rulerOk });
    return { rulerVisible: d.rulerVisible, rulerOk: d.rulerOk, fish: d.fish };
  } catch (e) {
    const fail: EstimateFail = stage === "photo" ? "photo" : timedOut ? "slow" : "offline";
    reportError("ai", e, { endpoint: "/api/batch", ms: Math.round(performance.now() - t0) });
    track("batch_result", { ok: false, ms: Math.round(performance.now() - t0), fail });
    return { fail };
  } finally {
    clearTimeout(timer);
  }
}

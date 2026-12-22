// Batch check: shrinks the photo to the size Claude reads and asks /api/batch for every fish in it.
// Gives up after BATCH_TIMEOUT_MS so the screen never hangs; the batch screen then says why.
import { claudeSize } from "./resize";
import { PipeHttpError, keepLast, pipeB, runPipeline } from "./pipeline";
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
// Two looks at most (the whole catch, then a close-up of the ruler if its numbers were too small).
export const BATCH_TIMEOUT_MS = 40000;

type Box = { x0: number; y0: number; x1: number; y1: number };

async function load(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

// The whole photo at the size Claude reads, or one part of it (fractions of the photo) at full detail.
function toJpeg(img: HTMLImageElement, part: Box = { x0: 0, y0: 0, x1: 1, y1: 1 }) {
  const sx = part.x0 * img.naturalWidth, sy = part.y0 * img.naturalHeight;
  const sw = (part.x1 - part.x0) * img.naturalWidth, sh = (part.y1 - part.y0) * img.naturalHeight;
  const [w, h] = claudeSize(Math.round(sw), Math.round(sh));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return { image: c.toDataURL("image/jpeg", 0.9).split(",")[1], width: w, height: h };
}

// The ruler's box with room around it, so the numbers at either end are not cut off.
function pad(b: Box): Box {
  const px = (b.x1 - b.x0) * 0.12 + 0.02, py = (b.y1 - b.y0) * 0.6 + 0.02;
  return {
    x0: Math.max(0, b.x0 - px),
    y0: Math.max(0, b.y0 - py),
    x1: Math.min(1, b.x1 + px),
    y1: Math.min(1, b.y1 + py),
  };
}

export async function batchCheck(photoUrl: string, upload = false): Promise<BatchResult | { fail: EstimateFail }> {
  const t0 = performance.now();
  let stage: "photo" | "request" = "photo";
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, BATCH_TIMEOUT_MS);
  try {
    // the cheaper pipeline (free fish detector + cut-out fish); falls back to the full photo
    if (pipeB()) {
      try {
        const r = await runPipeline(photoUrl, "batch", ctrl.signal, upload);
        if (r) {
          const ms = Math.round(performance.now() - t0);
          track("batch_result", { ok: true, ms, fish: r.fish.length, ruler: r.rulerVisible, rulerOk: r.rulerOk, pipe: "b", upload });
          keepLast({ pipe: "b", ...r });
          return { rulerVisible: r.rulerVisible, rulerOk: r.rulerOk, fish: r.fish };
        }
      } catch (e) {
        if (e instanceof PipeHttpError && e.status === 402) {
          track("batch_result", { ok: false, fail: e.reason === "tier" ? "tier" : "allowance", pipe: "b" });
          return { fail: e.reason === "tier" ? "tier" : "allowance" };
        }
        if (ctrl.signal.aborted) throw e;
        reportError("ai", e, { endpoint: "/api/fish", pipe: "b" });
      }
    }
    const img = await load(photoUrl);
    const body = { ...toJpeg(img), upload };
    stage = "request";
    const post = (b: unknown) =>
      apiCall("/api/batch", {
        method: "POST",
        headers: { "content-type": "application/json", ...idHeaders() },
        body: JSON.stringify(b),
        signal: ctrl.signal,
      });
    let res = await post(body);
    if (res.status === 402) {
      const r = await res.json().catch(() => ({}));
      track("batch_result", { ok: false, fail: r.reason === "tier" ? "tier" : "allowance" });
      return { fail: r.reason === "tier" ? "tier" : "allowance" };
    }
    let d = res.ok ? await res.json() : null;
    let zoomed = false;
    if (d?.ok && !d.rulerOk && d.rulerBox && d.fish.length) {
      // The ruler's numbers were too small to read in the whole photo: look again at just the ruler.
      const part = pad(d.rulerBox);
      const z = toJpeg(img, part);
      res = await post({ width: body.width, height: body.height, raw: d.raw, trainId: d.trainId, upload, zoom: { ...z, ...part } });
      const d2 = res.ok ? await res.json() : null;
      if (d2?.ok) d = d2;
      zoomed = true;
    }
    const ms = Math.round(performance.now() - t0);
    if (!d?.ok) {
      reportError("ai", new Error(`Batch request failed (${res.status})`), { endpoint: "/api/batch", status: res.status, ms });
      track("batch_result", { ok: false, status: res.status, ms, fail: "server" });
      return { fail: "server" };
    }
    keepLast({ pipe: "a", ...d });
    track("batch_result", { ok: true, ms, fish: d.fish.length, ruler: d.rulerVisible, rulerOk: d.rulerOk, zoomed });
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

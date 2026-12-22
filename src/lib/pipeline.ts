// The cheaper pipeline, on the phone: the free fish detector finds each fish (/api/detect, no AI), the
// phone cuts every fish out of the full-size photo, and two short AI looks follow (/api/fish): species and
// snout/tail on the cut-outs with a small view of the whole photo (where the ruler is), then a close-up
// of the ruler. Returns null when the detector finds no fish, so the caller uses the full-photo pipeline.
import { claudeSize } from "./resize";
import { apiCall, idHeaders } from "./track";

// Switched on after it measured at least as well as the full-photo pipeline (22 Dec 2026).
export const PIPE_B_ON = false;
/** Which pipeline this phone uses. Team tests can force one with localStorage cc.pipe = "a" or "b". */
export function pipeB() {
  try {
    const v = localStorage.getItem("cc.pipe");
    return PIPE_B_ON ? v !== "a" : v === "b";
  } catch {
    return PIPE_B_ON;
  }
}

type Box = { x0: number; y0: number; x1: number; y1: number };
type Pt = { x: number; y: number };
export type PipeFish = {
  speciesId: string | null;
  candidates: string[];
  confidence: "high" | "medium" | "low";
  box: Box;
  snout: Pt | null;
  tail: Pt | null;
  lengthCm: number | null;
  method: "points" | "estimate" | null;
  unsure: boolean;
};
export type PipeResult = {
  fish: PipeFish[];
  rulerVisible: boolean;
  rulerOk: boolean;
  scale: { a: Pt; b: Pt; cm: number } | null;
  trainId: string | null;
  sentBytes: number;
};
/** The last reading, kept on the page for the team's measuring scripts (WebKit). */
export function keepLast(x: unknown) {
  try {
    (globalThis as unknown as { __ccLast?: unknown }).__ccLast = x;
  } catch {}
}
export class PipeHttpError extends Error {
  constructor(public status: number, public reason?: string) {
    super(`pipeline ${status}`);
  }
}

async function load(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

function jpeg(img: HTMLImageElement, part: Box, maxEdge: number, maxTokens: number, q = 0.88) {
  const W = img.naturalWidth, H = img.naturalHeight;
  const sx = part.x0 * W, sy = part.y0 * H, sw = (part.x1 - part.x0) * W, sh = (part.y1 - part.y0) * H;
  const [w, h] = claudeSize(Math.max(1, Math.round(sw)), Math.max(1, Math.round(sh)), maxEdge, maxTokens);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return { image: c.toDataURL("image/jpeg", q).split(",")[1], w, h };
}

const pad = (b: Box, W: number, H: number, k: number) => {
  // k of the longer side, in pixels, so a fish's tail and snout are not cut off
  const px = (Math.max((b.x1 - b.x0) * W, (b.y1 - b.y0) * H) * k) / W;
  const py = (Math.max((b.x1 - b.x0) * W, (b.y1 - b.y0) * H) * k) / H;
  return { x0: Math.max(0, b.x0 - px), y0: Math.max(0, b.y0 - py), x1: Math.min(1, b.x1 + px), y1: Math.min(1, b.y1 + py) };
};
// the ruler's box with room around it, so the numbers at either end are not cut off
const padRuler = (b: Box): Box => {
  const px = (b.x1 - b.x0) * 0.12 + 0.02, py = (b.y1 - b.y0) * 0.6 + 0.02;
  return { x0: Math.max(0, b.x0 - px), y0: Math.max(0, b.y0 - py), x1: Math.min(1, b.x1 + px), y1: Math.min(1, b.y1 + py) };
};

async function post(path: string, body: unknown, signal: AbortSignal) {
  const res = await apiCall(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...idHeaders() },
    body: JSON.stringify(body),
    signal,
  });
  if (res.status === 402) {
    const d = await res.json().catch(() => ({}));
    throw new PipeHttpError(402, d.reason);
  }
  const d = res.ok ? await res.json().catch(() => null) : null;
  if (!d?.ok) throw new PipeHttpError(res.status);
  return d;
}

export async function runPipeline(
  photoUrl: string,
  kind: "single" | "batch",
  signal: AbortSignal,
  upload = false,
): Promise<PipeResult | null> {
  const img = await load(photoUrl);
  const W = img.naturalWidth, H = img.naturalHeight;
  const whole = { x0: 0, y0: 0, x1: 1, y1: 1 };
  let sent = 0;
  // 1. find the fish (free, no AI)
  const small = jpeg(img, whole, 768, 100000, 0.85);
  sent += small.image.length * 0.75;
  let found: Box[] = [];
  try {
    const d = await post("/api/detect", { image: small.image }, signal);
    found = d.fish;
  } catch (e) {
    if (signal.aborted) throw e;
    return null; // detector unavailable: use the full-photo pipeline
  }
  if (!found.length) return null;
  // a single check measures the biggest fish in the photo
  if (kind === "single") found = [found.reduce((a, b) => ((b.x1 - b.x0) * (b.y1 - b.y0) > (a.x1 - a.x0) * (a.y1 - a.y0) ? b : a))];
  found = found.slice(0, 12);
  // 2. cut every fish out of the full-size photo, plus a small view of the whole photo
  const crops = found.map((b) => {
    const p = pad(b, W, H, 0.06);
    const j = kind === "single" ? jpeg(img, p, 1024, 900) : jpeg(img, p, 512, 400);
    return { ...j, ...p };
  });
  const overview = jpeg(img, whole, 640, 420);
  sent += crops.reduce((s, c) => s + c.image.length * 0.75, 0) + overview.image.length * 0.75;
  const look = await post("/api/fish", { step: "look", kind, width: W, height: H, crops, overview, boxes: found, upload }, signal);
  if (look.result) return { ...look.result, trainId: look.trainId ?? null, sentBytes: Math.round(sent) };
  // 3. a full-detail close-up of the ruler
  const part = padRuler(look.rulerBox);
  const zoom = { ...jpeg(img, part, 1568, 1568, 0.9), ...part };
  sent += zoom.image.length * 0.75;
  const r = await post("/api/fish", { step: "ruler", kind, width: W, height: H, zoom, fish: look.fish, trainId: look.trainId, upload }, signal);
  return { fish: r.fish, rulerVisible: r.rulerVisible, rulerOk: r.rulerOk, scale: r.scale, trainId: look.trainId ?? null, sentBytes: Math.round(sent) };
}

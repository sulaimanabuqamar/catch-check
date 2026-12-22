// Batch check: one photo of a whole catch with a ruler in it. Claude finds every fish (box, species,
// snout and tail) and two or three numbered ruler marks; this code works out each fish's length from the
// ruler, the same maths as /api/estimate. The photo is sent once to Anthropic's Claude API.
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { clientIds, logEvent } from "@/lib/server-events";
import { SPECIES } from "@/data/species";
import { claudeSize } from "@/lib/resize";
import { relabelAi, saveTrainPhoto, wantsTraining } from "@/lib/train-store";
import { count, gate } from "@/lib/billing";

export const maxDuration = 30;

const MODEL = process.env.CC_VISION_MODEL ?? "claude-sonnet-5-5";
const IDS = SPECIES.map((s) => s.id);
const MAX_FISH = 12;

const PT = {
  type: "object",
  properties: { x: { type: "number" }, y: { type: "number" } },
  required: ["x", "y"],
  additionalProperties: false,
};
const MARK = {
  type: "object",
  properties: {
    label: { type: "string" },
    x: { type: "number" },
    y: { type: "number" },
    cm: { type: "number" },
  },
  required: ["label", "x", "y", "cm"],
  additionalProperties: false,
};
const INCH = {
  type: "object",
  properties: {
    label: { type: "string" },
    x: { type: "number" },
    y: { type: "number" },
    inches: { type: "number" },
  },
  required: ["label", "x", "y", "inches"],
  additionalProperties: false,
};
const BOX = {
  type: "object",
  properties: { x0: { type: "number" }, y0: { type: "number" }, x1: { type: "number" }, y1: { type: "number" } },
  required: ["x0", "y0", "x1", "y1"],
  additionalProperties: false,
};
const FISH = {
  type: "object",
  properties: {
    speciesId: { anyOf: [{ type: "string", enum: IDS }, { type: "null" }] },
    candidates: { type: "array", items: { type: "string", enum: IDS } },
    speciesConfidence: { type: "string", enum: ["high", "medium", "low"] },
    box: BOX,
    snout: { anyOf: [PT, { type: "null" }] },
    tail: { anyOf: [PT, { type: "null" }] },
    lengthCm: { anyOf: [{ type: "number" }, { type: "null" }] },
    ownCm: { anyOf: [{ type: "number" }, { type: "null" }] },
  },
  required: ["speciesId", "candidates", "speciesConfidence", "box", "snout", "tail", "lengthCm", "ownCm"],
  additionalProperties: false,
};
const RULER_SCHEMA = {
  type: "object",
  properties: {
    rulerVisible: { type: "boolean" },
    rulerNumbers: { type: "array", items: { type: "string" } },
    scales: { type: "string", enum: ["none", "cm", "inch", "cm and inch", "other"] },
    markUnit: { type: "string", enum: ["cm", "mm", "inch", "unclear", "none"] },
    mark1: { anyOf: [MARK, { type: "null" }] },
    mark2: { anyOf: [MARK, { type: "null" }] },
    markMid: { anyOf: [MARK, { type: "null" }] },
    inch1: { anyOf: [INCH, { type: "null" }] },
    inch2: { anyOf: [INCH, { type: "null" }] },
  },
  required: ["rulerVisible", "rulerNumbers", "scales", "markUnit", "mark1", "mark2", "markMid", "inch1", "inch2"],
  additionalProperties: false,
};
const SCHEMA = {
  type: "object",
  properties: {
    rulerVisible: { type: "boolean" },
    rulerBox: { anyOf: [BOX, { type: "null" }] },
    rulerNumbers: { type: "array", items: { type: "string" } },
    scales: { type: "string", enum: ["none", "cm", "inch", "cm and inch", "other"] },
    markUnit: { type: "string", enum: ["cm", "mm", "inch", "unclear", "none"] },
    mark1: { anyOf: [MARK, { type: "null" }] },
    mark2: { anyOf: [MARK, { type: "null" }] },
    markMid: { anyOf: [MARK, { type: "null" }] },
    inch1: { anyOf: [INCH, { type: "null" }] },
    inch2: { anyOf: [INCH, { type: "null" }] },
    fish: { type: "array", items: FISH },
  },
  required: ["rulerVisible", "rulerBox", "rulerNumbers", "scales", "markUnit", "mark1", "mark2", "markMid", "inch1", "inch2", "fish"],
  additionalProperties: false,
};

const LIST = SPECIES.map(
  (s) => `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}`,
).join("\n");

const RULER_TEXT = `rulerNumbers: every number printed along the ruler, from left to right, exactly as printed (empty if there is none or you cannot read them).
scales: which scales the ruler or tape carries. Many tape measures have inches along one edge and centimetres along the other ("cm and inch"). Tell the edges apart before reading: the centimetre edge has numbered marks about 1 cm apart with 10 small ticks between them, and its tens are often printed in red or bold (a red 30, then 1 2 3 … 9, then a red 40: those small numbers mean 31 … 39); the inch edge has numbers 2.54 times further apart, with half, quarter and eighth ticks and no tens marker.
mark1 and mark2: two numbered marks on the centimetre (or millimetre) edge you can read clearly, as far apart as possible; for each, label = the number as printed, cm = its full value in centimetres (convert mm to cm; the 7 after a red 30 is 37), and the point exactly on the mark's line at the ruler's edge. Only if there is no centimetre edge, or only the inch edge can be read, use the inch edge and give cm = inches × 2.54. markMid: a third readable numbered mark between them (or null). If you cannot read the numbers with certainty, set the marks to null; never guess a number.
markUnit: the edge the marks were read on: "cm", "mm", "inch", "unclear" if you cannot tell which edge it is, or "none".
inch1 and inch2: when the tape also has an inch edge, two numbered inch marks on it as far apart as possible (label as printed, inches = its value, the point on the mark's line); otherwise null.`;

const rulerPrompt = (w: number, h: number) => `This is a close-up of the ruler, tape measure or measuring board from a photo of a fish catch. The image is ${w}×${h} pixels; coordinates are absolute pixels of this image (origin top-left, x to the right, y down). rulerVisible: whether a ruler with numbers is in it. ${RULER_TEXT}`;

const prompt = (w: number, h: number) => `An angler or fisherman in Abu Dhabi photographed a whole catch: several fish laid out together, with a ruler, tape measure or measuring board in the photo. The image is ${w}×${h} pixels. All coordinates below are absolute pixels of this image (origin top-left, x to the right, y down).

1. The ruler. rulerVisible: whether there is one. rulerBox: a box around the whole ruler including its numbers (null if none). ${RULER_TEXT}

2. fish: every whole fish in the photo, up to ${MAX_FISH}, ordered left to right, then top to bottom. Skip fish that are cut off by the edge of the photo or mostly hidden. For each:
- box: the tightest box around the whole fish (x0,y0 top-left, x1,y1 bottom-right).
- speciesId: the matching id from this list, or null if it is none of them or you are not reasonably sure; candidates: up to 3 ids it could be, most likely first; speciesConfidence.
${LIST}
- snout: the tip of its snout or mouth; tail: the tip of its tail fin, the point furthest from the snout (null if not visible).
- lengthCm: your own estimate of its total length in cm, read from the ruler.
- ownCm: a second, independent estimate of its total length in cm made WITHOUT the ruler: from the fish itself (species, eye, fins, proportions) and the other fish and objects around it. It is a cross-check, so do not copy the ruler reading.`;

const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);

async function ask(
  usage: { input: number; output: number },
  key: string,
  image: string,
  text: string,
  schema: object,
  maxTokens: number,
  ms: number,
) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: AbortSignal.timeout(ms),
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
            { type: "text", text },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    const why = await res.text().catch(() => "");
    let msg = why;
    try {
      msg = JSON.parse(why)?.error?.message ?? why;
    } catch {}
    throw new Error(`model ${res.status}: ${String(msg).slice(0, 300)}`);
  }
  const data = await res.json();
  usage.input += Number(data.usage?.input_tokens) || 0;
  usage.output += Number(data.usage?.output_tokens) || 0;
  return JSON.parse(data.content?.find((b: { type: string }) => b.type === "text")?.text);
}

type Pt = { x: number; y: number };

// The ruler's scale in pixels per cm, with the same checks as the single-fish route.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ruler(out: any, w: number, h: number) {
  const m1 = out.mark1, m2 = out.mark2, mm = out.markMid;
  // inch marks the model forgot to convert; an edge it could not name gives no scale at all
  if (out.markUnit === "inch")
    for (const mk of [m1, m2, mm]) if (mk && Math.abs(mk.cm - parseFloat(mk.label)) < 0.01) mk.cm = mk.cm * 2.54;
  if (out.rulerVisible && out.markUnit === "unclear") return { pxPerCm: null as number | null, ok: false, unitUnclear: true };
  if (!m1 || !m2 || Math.abs(m2.cm - m1.cm) < 1) return { pxPerCm: null as number | null, ok: false };
  const d = Math.hypot(m2.x - m1.x, m2.y - m1.y);
  if (d < 10) return { pxPerCm: null, ok: false };
  let ok = true;
  // both edges read: an inch must span about 2.54 times the pixels of a centimetre
  const i1 = out.inch1, i2 = out.inch2;
  if (i1 && i2 && i1.inches !== i2.inches) {
    const di = Math.hypot(i2.x - i1.x, i2.y - i1.y);
    const ratio = di / Math.abs(i2.inches - i1.inches) / (d / Math.abs(m2.cm - m1.cm));
    if (di > 10 && (ratio < 2.2 || ratio > 2.9)) ok = false;
  }
  if (mm) {
    const dx = m2.x - m1.x, dy = m2.y - m1.y;
    const t = ((mm.x - m1.x) * dx + (mm.y - m1.y) * dy) / (dx * dx + dy * dy);
    ok = Math.abs(t - (mm.cm - m1.cm) / (m2.cm - m1.cm)) < 0.08;
  }
  const nums: number[] = (out.rulerNumbers ?? [])
    .map((x: string) => parseFloat(String(x).replace(",", ".")))
    .filter((x: number) => Number.isFinite(x));
  if (ok && nums.length >= 3) {
    const has = (l: string) => nums.includes(parseFloat(l));
    if (!has(m1.label) || !has(m2.label)) ok = false;
    for (let i = 1; i < nums.length && ok; i++) {
      const p = nums[i - 1], q = nums[i];
      if (Number.isInteger(p) && Number.isInteger(q) && q - p >= 10 && q % 10 === (p + 1) % 10) ok = false;
    }
  }
  void w; void h;
  return { pxPerCm: d / Math.abs(m2.cm - m1.cm), ok };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function measure(out: any, w: number, h: number) {
  const r = ruler(out, w, h);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fish = (Array.isArray(out.fish) ? out.fish : []).slice(0, MAX_FISH).map((f: any) => {
    const speciesId = IDS.includes(f.speciesId) ? f.speciesId : null;
    const snout: Pt | null = f.snout ? { x: clamp(f.snout.x, w), y: clamp(f.snout.y, h) } : null;
    const tail: Pt | null = f.tail ? { x: clamp(f.tail.x, w), y: clamp(f.tail.y, h) } : null;
    let lengthCm: number | null = null;
    let method: "points" | "estimate" | null = null;
    if (r.pxPerCm && snout && tail) {
      const v = Math.hypot(snout.x - tail.x, snout.y - tail.y) / r.pxPerCm;
      if (v > 3 && v < 400) {
        lengthCm = Math.round(v * 2) / 2;
        method = "points";
      }
    }
    const own = typeof f.lengthCm === "number" && f.lengthCm > 3 && f.lengthCm < 400 ? f.lengthCm : null;
    const free = typeof f.ownCm === "number" && f.ownCm > 3 && f.ownCm < 400 ? f.ownCm : null;
    if (lengthCm === null && own !== null) {
      lengthCm = Math.round(own * 2) / 2;
      method = "estimate";
    }
    const unsure =
      lengthCm === null ||
      lengthCm < 8 ||
      !r.ok ||
      method === "estimate" ||
      (method === "points" && own !== null && Math.abs(own - lengthCm) / Math.max(own, lengthCm) > 0.2) ||
      (method === "points" && free !== null && Math.abs(free - lengthCm) / Math.max(free, lengthCm) > 0.3);
    const freeOff = method === "points" && free !== null && lengthCm !== null && Math.abs(free - lengthCm) / Math.max(free, lengthCm) > 0.3;
    const b = f.box ?? {};
    const box = {
      x0: clamp(Math.min(b.x0, b.x1), w) / w,
      y0: clamp(Math.min(b.y0, b.y1), h) / h,
      x1: clamp(Math.max(b.x0, b.x1), w) / w,
      y1: clamp(Math.max(b.y0, b.y1), h) / h,
    };
    const candidates: string[] = [
      ...new Set<string>((f.candidates ?? []).filter((c: string) => IDS.includes(c) && c !== speciesId)),
    ].slice(0, 3);
    return { speciesId, candidates, confidence: f.speciesConfidence, box, lengthCm, method, unsure, modelLengthCm: own, ownCm: free, freeOff };
  });
  // Most measured fish far from their ruler-free estimate: the ruler itself was probably misread (a wrong
  // edge or scale). Treat the ruler as unread, so the app looks at it again close up and, if it still
  // disagrees, every length is marked for checking.
  const measured = fish.filter((f: { method: string | null }) => f.method === "points");
  const off = measured.filter((f: { freeOff: boolean }) => f.freeOff).length;
  let ok = r.ok;
  if (measured.length > 0 && off * 2 > measured.length) {
    ok = false;
    for (const f of fish) f.unsure = true;
  }
  const rb = out.rulerBox;
  const rulerBox = rb
    ? {
        x0: clamp(Math.min(rb.x0, rb.x1), w) / w,
        y0: clamp(Math.min(rb.y0, rb.y1), h) / h,
        x1: clamp(Math.max(rb.x0, rb.x1), w) / w,
        y1: clamp(Math.max(rb.y0, rb.y1), h) / h,
      }
    : null;
  return { rulerVisible: Boolean(out.rulerVisible), rulerOk: ok, unitUnclear: Boolean(r.unitUnclear), markUnit: out.markUnit ?? null, rulerBox, fish };
}

type Zoom = { image: string; width: number; height: number; x0: number; y0: number; x1: number; y1: number };

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ ok: false, reason: "not configured" }, { status: 503 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ ok: false }, { status: 403 });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: { image?: unknown; width?: unknown; height?: unknown; zoom?: Zoom; raw?: any; trainId?: unknown; upload?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const okImage = (im: unknown, a: number, b: number) =>
    typeof im === "string" && im.length >= 100 && im.length <= 3_500_000 && a > 0 && b > 0;
  const width = Number(body.width);
  const height = Number(body.height);
  const zoom = body.zoom;
  const isZoom = Boolean(zoom);
  if (isZoom) {
    const z = zoom as Zoom;
    const frac = [z.x0, z.y0, z.x1, z.y1].every((v) => typeof v === "number" && v >= 0 && v <= 1);
    if (!okImage(z.image, Number(z.width), Number(z.height)) || !frac || z.x1 <= z.x0 || z.y1 <= z.y0 || !body.raw || !(width > 0) || !(height > 0))
      return NextResponse.json({ ok: false }, { status: 400 });
  } else if (!okImage(body.image, width, height)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // w, h: the whole-catch image size the fish points refer to
  const [w, h] = claudeSize(width, height);

  const ids = clientIds(req);
  // whole-catch photos come with the paid plans; the close-up of the ruler is part of the same photo
  const g = isZoom
    ? { ok: true as const, plan: null }
    : await gate(db(), req, ids, "batch").catch(() => ({ ok: true as const, plan: null }));
  if (!g.ok) return NextResponse.json({ ok: false, reason: g.reason, plan: g.plan }, { status: 402 });
  const usage = { input: 0, output: 0 };
  const t0 = Date.now();
  const sent = isZoom ? (zoom as Zoom).image : (body.image as string);
  const record = (details: Record<string, unknown>) => {
    const sql = db();
    if (!sql) return;
    after(() =>
      logEvent(sql, {
        ...ids,
        name: "ai_request",
        screen: ids.screen ?? "batch",
        details: {
          ...details,
          kind: isZoom ? "batch-ruler" : "batch",
          upload: body.upload === true,
          ms: Date.now() - t0,
          tries: 1,
          inputTokens: usage.input,
          outputTokens: usage.output,
          model: MODEL,
          bytes: Math.round(sent.length * 0.75),
          w,
          h,
        },
      }).catch(() => {}),
    );
  };

  try {
    let out;
    if (isZoom) {
      // Second look: the client cut the ruler out of the full-size photo. Read its marks there, then
      // map them back into the whole-catch image so the fish points and the ruler share one scale.
      const z = zoom as Zoom;
      const [zw, zh] = claudeSize(Number(z.width), Number(z.height));
      const r = await ask(usage, key, z.image, rulerPrompt(zw, zh), RULER_SCHEMA, 1500, 20_000);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const map = (m: any) =>
        m && { ...m, x: (z.x0 + (m.x / zw) * (z.x1 - z.x0)) * w, y: (z.y0 + (m.y / zh) * (z.y1 - z.y0)) * h };
      out = {
        ...body.raw,
        rulerVisible: r.rulerVisible || body.raw.rulerVisible,
        rulerNumbers: r.rulerNumbers,
        scales: r.scales,
        markUnit: r.markUnit,
        mark1: map(r.mark1),
        mark2: map(r.mark2),
        markMid: map(r.markMid),
        inch1: map(r.inch1),
        inch2: map(r.inch2),
      };
    } else {
      out = await ask(usage, key, body.image as string, prompt(w, h), SCHEMA, 6000, 27_000);
    }
    const r = measure(out, w, h);
    record({ ok: true, fish: r.fish.length, ruler: r.rulerVisible, rulerOk: r.rulerOk });
    const sqlC = db();
    if (sqlC && !isZoom) after(() => count(sqlC, g.plan, ids, "batch").catch(() => {}));
    // shared for training (Settings): keep the whole-catch photo and every fish the AI found
    const sqlT = db();
    const labels = { fish: r.fish.map((f: { speciesId: string | null; candidates: string[]; box: unknown; lengthCm: number | null; unsure: boolean }) => ({ speciesId: f.speciesId, candidates: f.candidates, box: f.box, lengthCm: f.lengthCm, unsure: f.unsure })) };
    let trainId: string | null = null;
    if (sqlT && wantsTraining(req)) {
      if (!isZoom) {
        trainId = crypto.randomUUID();
        const id = trainId;
        after(() =>
          saveTrainPhoto(sqlT, { id, ids, kind: "batch", image: body.image as string, width: w, height: h, ai: labels }).catch(() => {}),
        );
      } else if (typeof body.trainId === "string") {
        trainId = body.trainId;
        const id = trainId;
        after(() => relabelAi(sqlT, id, ids.deviceId, labels).catch(() => {}));
      }
    }
    // raw: the model's own points, sent back with the ruler close-up if one is needed
    return NextResponse.json({ ok: true, ...r, raw: out, trainId });
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 400) : "model error";
    record({ ok: false, error: message });
    return NextResponse.json({ ok: false, reason: "model error" }, { status: 502 });
  }
}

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
  },
  required: ["speciesId", "candidates", "speciesConfidence", "box", "snout", "tail", "lengthCm"],
  additionalProperties: false,
};
const RULER_SCHEMA = {
  type: "object",
  properties: {
    rulerVisible: { type: "boolean" },
    rulerNumbers: { type: "array", items: { type: "string" } },
    mark1: { anyOf: [MARK, { type: "null" }] },
    mark2: { anyOf: [MARK, { type: "null" }] },
    markMid: { anyOf: [MARK, { type: "null" }] },
  },
  required: ["rulerVisible", "rulerNumbers", "mark1", "mark2", "markMid"],
  additionalProperties: false,
};
const SCHEMA = {
  type: "object",
  properties: {
    rulerVisible: { type: "boolean" },
    rulerBox: { anyOf: [BOX, { type: "null" }] },
    rulerNumbers: { type: "array", items: { type: "string" } },
    mark1: { anyOf: [MARK, { type: "null" }] },
    mark2: { anyOf: [MARK, { type: "null" }] },
    markMid: { anyOf: [MARK, { type: "null" }] },
    fish: { type: "array", items: FISH },
  },
  required: ["rulerVisible", "rulerBox", "rulerNumbers", "mark1", "mark2", "markMid", "fish"],
  additionalProperties: false,
};

const LIST = SPECIES.map(
  (s) => `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}`,
).join("\n");

const RULER_TEXT = `rulerNumbers: every number printed along the ruler, from left to right, exactly as printed (empty if there is none or you cannot read them). mark1 and mark2: two numbered marks you can read clearly, as far apart as possible; for each, label = the number as printed, cm = its value in centimetres (convert mm to cm, never use inches), and the point exactly on the mark's line at the ruler's edge. markMid: a third readable numbered mark between them (or null). If you cannot read the numbers with certainty, set the marks to null; never guess a number.`;

const rulerPrompt = (w: number, h: number) => `This is a close-up of the ruler, tape measure or measuring board from a photo of a fish catch. The image is ${w}×${h} pixels; coordinates are absolute pixels of this image (origin top-left, x to the right, y down). rulerVisible: whether a ruler with numbers is in it. ${RULER_TEXT}`;

const prompt = (w: number, h: number) => `An angler or fisherman in Abu Dhabi photographed a whole catch: several fish laid out together, with a ruler, tape measure or measuring board in the photo. The image is ${w}×${h} pixels. All coordinates below are absolute pixels of this image (origin top-left, x to the right, y down).

1. The ruler. rulerVisible: whether there is one. rulerBox: a box around the whole ruler including its numbers (null if none). ${RULER_TEXT}

2. fish: every whole fish in the photo, up to ${MAX_FISH}, ordered left to right, then top to bottom. Skip fish that are cut off by the edge of the photo or mostly hidden. For each:
- box: the tightest box around the whole fish (x0,y0 top-left, x1,y1 bottom-right).
- speciesId: the matching id from this list, or null if it is none of them or you are not reasonably sure; candidates: up to 3 ids it could be, most likely first; speciesConfidence.
${LIST}
- snout: the tip of its snout or mouth; tail: the tip of its tail fin, the point furthest from the snout (null if not visible).
- lengthCm: your own estimate of its total length in cm, read from the ruler.`;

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
  if (!m1 || !m2 || Math.abs(m2.cm - m1.cm) < 1) return { pxPerCm: null as number | null, ok: false };
  const d = Math.hypot(m2.x - m1.x, m2.y - m1.y);
  if (d < 10) return { pxPerCm: null, ok: false };
  let ok = true;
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
    if (lengthCm === null && own !== null) {
      lengthCm = Math.round(own * 2) / 2;
      method = "estimate";
    }
    const unsure =
      lengthCm === null ||
      lengthCm < 8 ||
      !r.ok ||
      method === "estimate" ||
      (method === "points" && own !== null && Math.abs(own - lengthCm) / Math.max(own, lengthCm) > 0.2);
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
    return { speciesId, candidates, confidence: f.speciesConfidence, box, lengthCm, method, unsure, modelLengthCm: own };
  });
  const rb = out.rulerBox;
  const rulerBox = rb
    ? {
        x0: clamp(Math.min(rb.x0, rb.x1), w) / w,
        y0: clamp(Math.min(rb.y0, rb.y1), h) / h,
        x1: clamp(Math.max(rb.x0, rb.x1), w) / w,
        y1: clamp(Math.max(rb.y0, rb.y1), h) / h,
      }
    : null;
  return { rulerVisible: Boolean(out.rulerVisible), rulerOk: r.ok, rulerBox, fish };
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
        mark1: map(r.mark1),
        mark2: map(r.mark2),
        markMid: map(r.markMid),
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

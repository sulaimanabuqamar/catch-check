// Guesses the species and total length of a fish from one photo.
// With a ruler or scale in the photo, Claude points at two marks and at the snout and tail tip and
// this code does the measurement maths. With no scale, Claude estimates the length from the fish
// and anything of known size around it, and the app tells the angler it is a guess. The photo is sent once to Anthropic's Claude API and is not stored.
import { NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { clientIds, logEvent } from "@/lib/server-events";
import { SPECIES } from "@/data/species";
import { claudeSize } from "@/lib/resize";
import { saveTrainPhoto, wantsTraining } from "@/lib/train-store";
import { count, gate } from "@/lib/billing";

export const maxDuration = 30;

const MODEL = process.env.CC_VISION_MODEL ?? "claude-sonnet-5-5";
const IDS = SPECIES.map((s) => s.id);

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
const SCHEMA = {
  type: "object",
  properties: {
    candidates: { type: "array", items: { type: "string", enum: IDS } },
    speciesId: { anyOf: [{ type: "string", enum: IDS }, { type: "null" }] },
    speciesConfidence: { type: "string", enum: ["high", "medium", "low"] },
    rulerVisible: { type: "boolean" },
    rulerNumbers: { type: "array", items: { type: "string" } },
    scales: { type: "string", enum: ["none", "cm", "inch", "cm and inch", "other"] },
    markUnit: { type: "string", enum: ["cm", "mm", "inch", "unclear", "none"] },
    mark1: { anyOf: [MARK, { type: "null" }] },
    mark2: { anyOf: [MARK, { type: "null" }] },
    markMid: { anyOf: [MARK, { type: "null" }] },
    snout: { anyOf: [PT, { type: "null" }] },
    tail: { anyOf: [PT, { type: "null" }] },
    inch1: { anyOf: [INCH, { type: "null" }] },
    inch2: { anyOf: [INCH, { type: "null" }] },
    lengthCm: { anyOf: [{ type: "number" }, { type: "null" }] },
    ownCm: { anyOf: [{ type: "number" }, { type: "null" }] },
  },
  required: [
    "candidates",
    "speciesId",
    "speciesConfidence",
    "rulerVisible",
    "rulerNumbers",
    "scales",
    "markUnit",
    "mark1",
    "mark2",
    "markMid",
    "snout",
    "tail",
    "inch1",
    "inch2",
    "lengthCm",
    "ownCm",
  ],
  additionalProperties: false,
};

const LIST = SPECIES.map(
  (s) =>
    `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}`,
).join("\n");

const prompt = (
  w: number,
  h: number,
) => `A recreational angler in Abu Dhabi photographed a fish, usually next to a ruler, tape measure or measuring board. The image is ${w}×${h} pixels.

1. Species. candidates: up to 3 ids from this list that the fish could be, most likely first (empty if none fit). speciesId: the matching id, or null if it is none of them or you are not reasonably sure.
${LIST}

2. rulerNumbers: every number printed along the ruler or scale, from left to right, exactly as printed (an empty list if there is none). Look closely: a tick line can run through a two-digit number.
scales: which scales the ruler or tape carries. Many tape measures have inches along one edge and centimetres along the other ("cm and inch"). Tell the edges apart before reading anything:
- centimetre edge: numbered marks about 1 cm apart with 10 small ticks between them; the tens are often printed in red or bold (a red 30, then 1 2 3 … 9, then a red 40: those small numbers mean 31, 32 … 39);
- inch edge: numbers 2.54 times further apart than on the centimetre edge, with half, quarter and eighth ticks and no tens marker.

3. Points, in absolute pixel coordinates of this ${w}×${h} image (origin top-left, x to the right, y down):
- mark1 and mark2: two numbered marks on the centimetre (or millimetre) edge that you can read clearly, as far apart as possible: when the fish covers the middle of the ruler, take one near each end. For each: label = the number printed at that mark, as it appears in rulerNumbers, cm = its full value in centimetres (convert mm to cm; on a tape with red tens, the 7 after a red 30 is 37). Put each point exactly on the mark's line, at the ruler's edge. Only if the ruler has no centimetre edge, or only its inch edge can be read, read the marks on the inch edge and give cm = inches × 2.54.
- markUnit: the edge mark1 and mark2 were read on: "cm", "mm", "inch", "unclear" if you cannot tell which edge they are on, or "none" with no marks.
- inch1 and inch2: when the tape also has an inch edge, two numbered inch marks on it as far apart as possible (label as printed, inches = its value, the point on the mark's line); otherwise null.
- markMid: a third numbered mark between mark1 and mark2 if one is readable (otherwise null), same fields. Read all three labels from left to right before answering: their values must rise or fall evenly along the ruler.
  A printed scale bar labelled with a length (for example "10 cm") counts as a scale: use its two ends as mark1 and mark2 and set markMid to null.
- snout: the tip of the fish's snout or mouth.
- tail: the tip of the tail fin, the point furthest from the snout.
If there is no ruler or scale with readable marks, set rulerVisible false and mark1, mark2, markMid to null. If the fish's ends are not visible, set snout and tail to null.

4. lengthCm: your own estimate of the fish's total length in cm. With a scale, read it from the scale. With no scale, estimate it from the species' usual body proportions and anything of known size in the photo (a hand, a foot, a shoe, deck boards, a cool box, a rod, a phone); give your best single number. Null only if no fish is visible.

5. ownCm: a second, independent estimate of the fish's total length in cm made WITHOUT the ruler or tape: from the fish itself (its species, eye, fins and proportions) and anything else of known size in the photo. It is a cross-check on the ruler reading, so do not copy that reading. Null only if no fish is visible.`;

const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);

// One reading of the photo by the model.
async function ask(
  usage: { input: number; output: number },
  key: string,
  image: string,
  w: number,
  h: number,
  ms: number,
  stop?: AbortSignal,
) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: stop ? AbortSignal.any([AbortSignal.timeout(ms), stop]) : AbortSignal.timeout(ms),
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2000,
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: SCHEMA },
      },
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: "image/jpeg", data: image },
            },
            { type: "text", text: prompt(w, h) },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    // keep the API's own error text (it never contains the photo or the key) for the error log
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
  return JSON.parse(
    data.content?.find((b: { type: string }) => b.type === "text")?.text,
  );
}

// Turns one reading into a length, with the checks that decide whether to warn the angler.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function measure(out: any, w: number, h: number) {
  const speciesId = IDS.includes(out.speciesId) ? out.speciesId : null;
  const rel = (p: { x: number; y: number } | null) =>
    p ? { x: clamp(p.x, w) / w, y: clamp(p.y, h) / h } : null;
  const a = rel(out.mark1);
  const b = rel(out.mark2);
  const snout = rel(out.snout);
  const tail = rel(out.tail);
  // Inch marks: the model should give their value in cm (× 2.54); if it copied the inch number instead, convert.
  if (out.markUnit === "inch")
    for (const mk of [out.mark1, out.mark2, out.markMid])
      if (mk && Math.abs(mk.cm - parseFloat(mk.label)) < 0.01) mk.cm = mk.cm * 2.54;
  // It could not tell the inch edge from the centimetre edge: no length from the ruler, ask the angler.
  const unitUnclear = Boolean(out.rulerVisible) && out.markUnit === "unclear";
  const rulerCm =
    out.mark1 && out.mark2 && !unitUnclear ? Math.abs(out.mark2.cm - out.mark1.cm) : 0;
  // Third mark: its position along mark1→mark2 must match its value. A misread label breaks this.
  const m = rel(out.markMid);
  let ruleOk = true;
  if (
    a &&
    b &&
    m &&
    out.mark1 &&
    out.mark2 &&
    out.markMid &&
    out.mark2.cm !== out.mark1.cm
  ) {
    const dx = (b.x - a.x) * w,
      dy = (b.y - a.y) * h;
    const t =
      ((m.x - a.x) * w * dx + (m.y - a.y) * h * dy) / (dx * dx + dy * dy);
    const want =
      (out.markMid.cm - out.mark1.cm) / (out.mark2.cm - out.mark1.cm);
    ruleOk = Math.abs(t - want) < 0.08;
  }
  // The two marks' labels must be among the printed numbers the model listed, and the list must
  // not show a hidden tens digit (…8, 9, 20 means the "9" was really 19: the labels were misread).
  const nums: number[] = (out.rulerNumbers ?? [])
    .map((x: string) => parseFloat(String(x).replace(",", ".")))
    .filter((x: number) => Number.isFinite(x));
  if (ruleOk && out.mark1 && out.mark2 && nums.length >= 3) {
    const has = (l: string) => nums.includes(parseFloat(l));
    if (!has(out.mark1.label) || !has(out.mark2.label)) ruleOk = false;
    for (let i = 1; i < nums.length && ruleOk; i++) {
      const p = nums[i - 1],
        q = nums[i];
      if (
        Number.isInteger(p) &&
        Number.isInteger(q) &&
        q - p >= 10 &&
        q % 10 === (p + 1) % 10
      )
        ruleOk = false;
    }
  }

  // measurement maths: fish length in pixels ÷ pixels per cm (using real pixel distances)
  const px = (p: { x: number; y: number }, q: { x: number; y: number }) =>
    Math.hypot((p.x - q.x) * w, (p.y - q.y) * h);
  // A tape with both edges: an inch on the inch edge must span about 2.54 times the pixels of a cm on the
  // cm edge. If it does not (for example inch numbers read as centimetres), the reading is not trusted.
  const i1 = rel(out.inch1),
    i2 = rel(out.inch2);
  let scaleRatio: number | null = null;
  if (a && b && i1 && i2 && out.inch1 && out.inch2 && rulerCm >= 1 && out.inch1.inches !== out.inch2.inches && px(a, b) > 10 && px(i1, i2) > 10) {
    const perCm = px(a, b) / rulerCm;
    const perInch = px(i1, i2) / Math.abs(out.inch2.inches - out.inch1.inches);
    scaleRatio = perInch / perCm;
    if (scaleRatio < 2.2 || scaleRatio > 2.9) ruleOk = false;
  }
  let lengthCm: number | null = null;
  let method: "points" | "estimate" | null = null;
  if (!unitUnclear && a && b && snout && tail && rulerCm >= 1 && px(a, b) > 10) {
    const v = (px(snout, tail) / px(a, b)) * rulerCm;
    if (v > 3 && v < 400) {
      lengthCm = Math.round(v * 2) / 2;
      method = "points";
    }
  }
  if (
    lengthCm === null &&
    !unitUnclear &&
    typeof out.lengthCm === "number" &&
    out.lengthCm > 3 &&
    out.lengthCm < 400
  ) {
    lengthCm = Math.round(out.lengthCm * 2) / 2;
    method = "estimate";
  }

  // Two readings of the same photo: the measured points and the model's own estimate.
  // If they disagree, or the ruler labels don't add up, ask the angler to check the length.
  const own = typeof out.lengthCm === "number" ? out.lengthCm : null;
  // A third reading made without the ruler: more than 30% away from the ruler length means the ruler
  // was probably misread (a wrong edge, a wrong scale), so the photo is read again and, if it still
  // disagrees, the angler is asked to check.
  const free = typeof out.ownCm === "number" && out.ownCm > 3 ? out.ownCm : null;
  const freeOff = method === "points" && free !== null && lengthCm !== null && Math.abs(free - lengthCm) / Math.max(free, lengthCm) > 0.3;
  const unsure =
    unitUnclear ||
    lengthCm === null ||
    lengthCm < 8 ||
    !ruleOk ||
    freeOff ||
    (method === "points" &&
      own !== null &&
      Math.abs(own - lengthCm) / Math.max(own, lengthCm) > 0.2);

  const candidates: string[] = [
    ...new Set<string>(
      (out.candidates ?? []).filter(
        (c: string) => IDS.includes(c) && c !== speciesId,
      ),
    ),
  ].slice(0, 3);

  return {
    unsure,
    speciesId,
    candidates,
    speciesConfidence: out.speciesConfidence,
    rulerVisible: Boolean(out.rulerVisible),
    // true when the length is the model's guess with no scale to measure against
    guess: lengthCm !== null && method === "estimate" && !out.rulerVisible,
    lengthCm,
    method,
    modelLengthCm: typeof out.lengthCm === "number" ? out.lengthCm : null,
    ownCm: free,
    markUnit: out.markUnit ?? null,
    scales: out.scales ?? null,
    scaleRatio: scaleRatio === null ? null : Math.round(scaleRatio * 100) / 100,
    unitUnclear,
    ruleOk,
    labels: [out.mark1?.label, out.markMid?.label, out.mark2?.label],
    rulerNumbers: out.rulerNumbers,
    points: method === "points" ? { a, b, snout, tail, rulerCm } : null,
  };
}

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key)
    return NextResponse.json(
      { ok: false, reason: "not configured" },
      { status: 503 },
    );

  // Only this app's own pages may call this (it costs money per photo).
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host)
    return NextResponse.json({ ok: false }, { status: 403 });

  let body: { image?: unknown; width?: unknown; height?: unknown; upload?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const { image } = body;
  const width = Number(body.width);
  const height = Number(body.height);
  if (
    typeof image !== "string" ||
    image.length < 100 ||
    image.length > 3_500_000 ||
    !(width > 0) ||
    !(height > 0)
  ) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // the size Claude actually sees (equal to width × height when the app pre-resized)
  const [w, h] = claudeSize(width, height);

  // one "ai_request" event per photo, written after the reply is sent (tokens, time, result)
  const ids = clientIds(req);
  // the plan's photos this month, checked while the AI already reads the photo (a database hiccup
  // never blocks a check); with no photo left the AI request is stopped and the app is told why
  const stop = new AbortController();
  const gateP = gate(db(), req, ids, "single").catch(() => ({ ok: true as const, plan: null }));
  gateP.then((x) => !x.ok && stop.abort());
  const denied = async () => {
    const x = await gateP;
    return x.ok ? null : NextResponse.json({ ok: false, reason: x.reason, plan: x.plan }, { status: 402 });
  };
  const usage = { input: 0, output: 0 };
  const t0 = Date.now();
  let tries = 0;
  const record = (details: Record<string, unknown>) => {
    const sql = db();
    if (!sql) return;
    after(() =>
      logEvent(sql, {
        ...ids,
        name: "ai_request",
        screen: ids.screen ?? "check:estimating",
        details: {
          ...details,
          ms: Date.now() - t0,
          tries,
          inputTokens: usage.input,
          outputTokens: usage.output,
          model: MODEL,
          upload: body.upload === true,
          bytes: Math.round((image as string).length * 0.75),
          w,
          h,
        },
      }).catch(() => {}),
    );
  };

  try {
    // Read the photo; if the length is missing or doubtful, read it once more and keep the better reading.
    tries = 1;
    let r = measure(await ask(usage, key, image, w, h, 15_000, stop.signal), w, h);
    const left = 27_000 - (Date.now() - t0);
    if (
      (r.lengthCm === null && r.rulerVisible) ||
      (r.lengthCm !== null && r.unsure) ||
      r.unitUnclear
    ) {
      if (left > 6_000) {
        try {
          tries = 2;
          const r2 = measure(await ask(usage, key, image, w, h, left, stop.signal), w, h);
          const score = (x: typeof r) =>
            x.unitUnclear ? -1 : x.lengthCm === null ? 0 : x.unsure ? 1 : 2;
          if (score(r2) > score(r)) r = r2;
        } catch {}
      }
    }
    const no = await denied();
    if (no) return no;
    const g = await gateP;
    const sqlC = db();
    if (sqlC) after(() => count(sqlC, g.plan, ids, "single").catch(() => {}));
    // shared for training (Settings): keep the photo the AI saw with what it read
    const trainId = wantsTraining(req) ? crypto.randomUUID() : null;
    const sqlT = db();
    if (trainId && sqlT)
      after(() =>
        saveTrainPhoto(sqlT, {
          id: trainId,
          ids,
          kind: "single",
          image: image as string,
          width: w,
          height: h,
          ai: { speciesId: r.speciesId, candidates: r.candidates, lengthCm: r.lengthCm, unsure: r.unsure, points: r.points },
        }).catch(() => {}),
      );
    record({
      ok: true,
      speciesId: r.speciesId,
      confidence: r.speciesConfidence,
      lengthCm: r.lengthCm,
      unsure: r.unsure,
      ruler: r.rulerVisible,
    });
    return NextResponse.json({ ok: true, ...r, trainId });
  } catch (e) {
    const no = await denied();
    if (no) return no;
    const message =
      e instanceof Error ? e.message.slice(0, 400) : "model error";
    record({ ok: false, error: message });
    return NextResponse.json(
      { ok: false, reason: "model error" },
      { status: 502 },
    );
  }
}

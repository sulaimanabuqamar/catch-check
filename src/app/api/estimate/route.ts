// Guesses the species and total length of a fish from one photo.
// With a ruler or scale in the photo, Claude points at two marks and at the snout and tail tip and
// this code does the measurement maths. With no scale, Claude estimates the length from the fish
// and anything of known size around it, and the app tells the angler it is a guess. A toy or model fish is
// never named: the app offers the 3 fish it looks most like and the person picks. The photo is sent once to Anthropic's Claude API and is not stored.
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
const SCHEMA = {
  type: "object",
  properties: {
    candidates: { type: "array", items: { type: "string", enum: IDS } },
    speciesId: { anyOf: [{ type: "string", enum: IDS }, { type: "null" }] },
    speciesConfidence: { type: "string", enum: ["high", "medium", "low"] },
    rulerVisible: { type: "boolean" },
    rulerNumbers: { type: "array", items: { type: "string" } },
    mark1: { anyOf: [MARK, { type: "null" }] },
    mark2: { anyOf: [MARK, { type: "null" }] },
    markMid: { anyOf: [MARK, { type: "null" }] },
    snout: { anyOf: [PT, { type: "null" }] },
    tail: { anyOf: [PT, { type: "null" }] },
    lengthCm: { anyOf: [{ type: "number" }, { type: "null" }] },
  },
  required: [
    "candidates",
    "speciesId",
    "speciesConfidence",
    "rulerVisible",
    "rulerNumbers",
    "mark1",
    "mark2",
    "markMid",
    "snout",
    "tail",
    "lengthCm",
  ],
  additionalProperties: false,
};

const LIST = SPECIES.map(
  (s) =>
    `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}${s.look ? ` [${s.look}]` : ""}`,
).join("\n");

// The toy question keeps the list the toys on the team's table were tested with (23 and 24 Dec 2026).
const ADDED = ["biah", "halwayoo"];
const TOY_IDS = IDS.filter((id) => !ADDED.includes(id));
const TOY_LIST = SPECIES.filter((s) => TOY_IDS.includes(s.id))
  .map((s) =>
    s.id === "sultan-ibrahim"
      ? "sultan-ibrahim: Sultan Ibrahim / سلطان إبراهيم"
      : `${s.id}: ${s.local}${s.en ? ` / ${s.en}` : ""} / ${s.ar}${s.latin ? ` (${s.latin})` : ""}`,
  )
  .join("\n");

const prompt = (
  w: number,
  h: number,
) => `A recreational angler in Abu Dhabi photographed a fish, usually next to a ruler, tape measure or measuring board. The image is ${w}×${h} pixels.

1. Species. candidates: up to 3 ids from this list that the fish could be, most likely first (empty if none fit). speciesId: the matching id, or null if it is none of them or you are not reasonably sure.
${LIST}

2. rulerNumbers: every number printed along the ruler or scale, from left to right, exactly as printed (an empty list if there is none). Look closely: a tick line can run through a two-digit number.

3. Points, in absolute pixel coordinates of this ${w}×${h} image (origin top-left, x to the right, y down):
- mark1 and mark2: two numbered marks on the ruler or scale that you can read clearly, as far apart as possible: when the fish covers the middle of the ruler, take one near each end. For each: label = the number printed at that mark, as it appears in rulerNumbers, cm = its value in centimetres (convert mm to cm; use the centimetre scale, never inches). Put each point exactly on the mark's line, at the ruler's edge.
- markMid: a third numbered mark between mark1 and mark2 if one is readable (otherwise null), same fields. Read all three labels from left to right before answering: their values must rise or fall evenly along the ruler.
  A printed scale bar labelled with a length (for example "10 cm") counts as a scale: use its two ends as mark1 and mark2 and set markMid to null.
- snout: the tip of the fish's snout or mouth.
- tail: the tip of the tail fin, the point furthest from the snout.
If there is no ruler or scale with readable marks, set rulerVisible false and mark1, mark2, markMid to null. If the fish's ends are not visible, set snout and tail to null.

4. lengthCm: your own estimate of the fish's total length in cm. With a scale, read it from the scale. With no scale, estimate it from the species' usual body proportions and anything of known size in the photo (a hand, a foot, a shoe, deck boards, a cool box, a rod, a phone); give your best single number. Null only if no fish is visible.`;

// Asked only when the first reading cannot name the fish, so the reading of a fish it knows is untouched.
const TOY_SCHEMA = {
  type: "object",
  properties: {
    toy: { type: "boolean" },
    closest1: { type: "string", enum: TOY_IDS },
    closest2: { type: "string", enum: TOY_IDS },
    closest3: { type: "string", enum: TOY_IDS },
    scale: { type: "string" },
    lengthCm: { type: "number" },
  },
  required: ["toy", "closest1", "closest2", "closest3", "scale", "lengthCm"],
  additionalProperties: false,
};
const toyPrompt = (w: number, h: number) => `A photo (${w}×${h} pixels) of a fish, or of a toy or model of a fish.

1. toy: true only if the object itself is plainly an artificial fish: a plastic, rubber, wooden, plush or ceramic toy or model, or a decoration. A real fish is never a toy, however it looks: dead, stiff, wet, faded, glossy, cut out, on ice, under water or badly lit. If you are not sure, false.

If toy is true, answer the rest for the toy. If it is false, the rest is not used: give any ids, "" and 0.

2. closest1, closest2, closest3: three different ids from this list, the fish the toy looks most like, the best match first. Compare body shape, fins, tail, colours and markings. None has to be a perfect match.
${TOY_LIST}

3. scale: one short sentence: what in the photo shows how big the toy is (a hand, a phone, a table edge, a tile, a shoe, the texture of a carpet or wood), or "nothing".

4. lengthCm: how long the toy itself is in cm, from the tip of the snout to the tip of the tail, as an object lying there. Never the usual size of the living fish. Toy and model fish are made to be held in the hands: most are 15 to 35 cm long, whatever fish they copy. Stay in that range unless the photo clearly shows a smaller or larger one. Judge it from the scale you found and from how much of the photo it fills when a person takes a photo from standing or leaning height. Give your best single number.`;

// the number people can read at a mark: as printed, or its cm value when the label is not a plain number ("10 cm")
const printed = (m: { label: string; cm: number }) => (/^\d+(\.\d+)?$/.test(m.label.trim()) ? Number(m.label) : m.cm);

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
  what: { schema: object; text: string } = { schema: SCHEMA, text: prompt(w, h) },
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
        format: { type: "json_schema", schema: what.schema },
      },
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: "image/jpeg", data: image },
            },
            { type: "text", text: what.text },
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

// A fish photographed lengthways stands on its head or tail in the picture, and the model then misses fish it names
// at once when they lie on their side (a plain grey Safi, 24 Dec 2026). This is the same photo turned on its side.
async function onItsSide(image: string) {
  const sharp = (await import("sharp")).default;
  return (await sharp(Buffer.from(image, "base64")).rotate(270).jpeg({ quality: 88 }).toBuffer()).toString("base64");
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
  const rulerCm =
    out.mark1 && out.mark2 ? Math.abs(out.mark2.cm - out.mark1.cm) : 0;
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
  let lengthCm: number | null = null;
  let method: "points" | "estimate" | null = null;
  if (a && b && snout && tail && rulerCm >= 1 && px(a, b) > 10) {
    const v = (px(snout, tail) / px(a, b)) * rulerCm;
    if (v > 3 && v < 400) {
      lengthCm = Math.round(v * 2) / 2;
      method = "points";
    }
  }
  if (
    lengthCm === null &&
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
  const unsure =
    lengthCm === null ||
    lengthCm < 8 ||
    !ruleOk ||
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
    toy: false,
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
    ruleOk,
    labels: [out.mark1?.label, out.markMid?.label, out.mark2?.label],
    rulerNumbers: out.rulerNumbers,
    // aCm and bCm: the numbers printed on the tape at the two scale dots, shown beside them
    points: method === "points" ? { a, b, snout, tail, rulerCm, aCm: printed(out.mark1), bCm: printed(out.mark2) } : null,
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
    // Read the photo; if the length is missing (with or without a ruler) or doubtful, read it once more and keep the better reading.
    tries = 1;
    let r = measure(await ask(usage, key, image, w, h, 15_000, stop.signal), w, h);
    // the phone stops waiting at 25 s, so nothing here may run past that
    const left = () => 23_500 - (Date.now() - t0);
    // No name: is it a toy or model? Then the 3 fish it looks most like are offered (the person picks, the app never
    // does), and the length is the toy's own size, measured when there is a tape in the photo.
    // At the same time an upright photo is looked at once more on its side; a fish seen only there joins the choices.
    let sideFish: string | null = null;
    if ((r.speciesId === null || r.speciesConfidence === "low") && left() > 5_000) {
      const side =
        h > w
          ? onItsSide(image)
              .then((turned) => ask(usage, key, turned, h, w, left(), stop.signal))
              .then((o) => (IDS.includes(o.speciesId) && o.speciesConfidence !== "low" ? (o.speciesId as string) : null))
              .catch(() => null)
          : Promise.resolve(null);
      if (h > w) tries++;
      try {
        tries++;
        const x = await ask(usage, key, image, w, h, left(), stop.signal, { schema: TOY_SCHEMA, text: toyPrompt(w, h) });
        if (x.toy === true) {
          const near = [...new Set<string>([x.closest1, x.closest2, x.closest3, ...r.candidates])].filter((id) => TOY_IDS.includes(id)).slice(0, 3);
          r = { ...r, toy: true, speciesId: null, candidates: near };
          if (r.method !== "points" && typeof x.lengthCm === "number" && x.lengthCm > 3 && x.lengthCm < 400)
            r = { ...r, lengthCm: Math.round(x.lengthCm * 2) / 2, method: "estimate", guess: !r.rulerVisible, unsure: x.lengthCm < 8 };
        }
      } catch {}
      if (!r.toy) sideFish = await side;
    }
    if (!r.toy && (r.lengthCm === null || r.unsure) && left() > 5_000) {
      try {
        tries++;
        const r2 = measure(await ask(usage, key, image, w, h, left(), stop.signal), w, h);
        const score = (x: typeof r) => (x.lengthCm === null ? 0 : x.unsure ? 1 : 2);
        if (score(r2) > score(r)) r = r2;
      } catch {}
    }
    // never the answer by itself: the person picks
    if (sideFish && sideFish !== r.speciesId && !r.candidates.includes(sideFish)) r = { ...r, candidates: [sideFish, ...r.candidates].slice(0, 3) };
    const no = await denied();
    if (no) return no;
    const g = await gateP;
    const sqlC = db();
    if (sqlC) after(() => count(sqlC, g.plan, ids, "single").catch(() => {}));
    // shared for training (Settings): keep the photo the AI saw with what it read
    const trainId = wantsTraining(req) && !r.toy ? crypto.randomUUID() : null;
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
      toy: r.toy,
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

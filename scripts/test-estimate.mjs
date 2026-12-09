// Accuracy test for the AI length guess: finds Commons photos of fish next to a ruler or
// measuring board whose description states the length, runs each through the live
// /api/estimate, and prints guess vs stated length. Usage: node scripts/test-estimate.mjs
const UA = "CatchCheck/0.1 (student hackathon project; accuracy test)";
const APP = process.env.URL ?? "https://catch-check.vercel.app";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s = "") => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

async function json(url) {
  for (let i = 0; i < 4; i++) {
    await sleep(800);
    try {
      const r = await fetch(url, { headers: { "user-agent": UA } });
      if (r.ok) return r.json();
    } catch {}
    await sleep(3000 * (i + 1));
  }
  return null;
}

const QUERIES = [
  "measuring board",
  "fish measuring board",
  "fish ruler",
  "fish scale bar mm",
  "fish total length mm",
  "fish standard length mm",
  "fish specimen cm",
  "caught fish ruler",
  "fish tape measure",
  "fish length measurement",
  "lanternfish measuring board",
  "trout ruler",
  "bass measuring",
];
// a length stated in the description, e.g. "45 cm", "TL 23.5 cm", "95 mm"
const LEN = /(\d{1,3}(?:[.,]\d)?)\s?(cm|mm)\b/i;

const seen = new Set();
const picks = [];
for (const q of QUERIES) {
  const d = await json(
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=50&gsrsearch=${encodeURIComponent(q + " filetype:bitmap")}&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=1568&format=json`,
  );
  for (const p of Object.values(d?.query?.pages ?? {})) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/jpeg|png/.test(ii.mime) || seen.has(p.title)) continue;
    const desc = strip(ii.extmetadata?.ImageDescription?.value) + " " + p.title;
    const m = desc.match(LEN);
    if (!m) continue;
    seen.add(p.title);
    const stated = m[2].toLowerCase() === "mm" ? parseFloat(m[1].replace(",", ".")) / 10 : parseFloat(m[1].replace(",", "."));
    if (stated < 5 || stated > 200) continue;
    picks.push({ title: p.title.replace(/^File:/, ""), page: ii.descriptionurl, thumb: ii.thumburl, width: ii.thumbwidth, height: ii.thumbheight, stated, desc: desc.slice(0, 160) });
  }
  if (picks.length >= 20) break;
}

const ONLY = (process.env.TEST_ONLY ?? "").split("|").filter(Boolean);
if (ONLY.length) picks.splice(0, picks.length, ...picks.filter((p) => ONLY.some((o) => p.title.startsWith(o))));
console.log(`found ${picks.length} photos with a stated length\n`);
for (const p of picks.slice(0, 20)) {
  try {
    const img = await fetch(p.thumb, { headers: { "user-agent": UA } });
    const image = Buffer.from(await img.arrayBuffer()).toString("base64");
    const t = Date.now();
    const r = await fetch(`${APP}/api/estimate`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: APP },
      body: JSON.stringify({ image, width: p.width, height: p.height }),
    });
    const g = await r.json();
    const diff = g.lengthCm != null ? (g.lengthCm - p.stated).toFixed(1) : "—";
    console.log(
      [p.title, `stated ${p.stated} cm`, `guess ${g.lengthCm ?? "none"} (${g.method ?? "-"}; model said ${g.modelLengthCm ?? "none"}; ${g.unsure ? "FLAGGED" : "ok"})`, `diff ${diff}`, `ruleOk ${g.ruleOk} ${JSON.stringify(g.labels)} ${JSON.stringify(g.rulerNumbers)}`, `ruler ${g.rulerVisible}`, `${((Date.now() - t) / 1000).toFixed(1)}s`].join(" | "),
    );
    console.log("   ", p.desc);
  } catch (e) {
    console.log(p.title, "error", String(e));
  }
}

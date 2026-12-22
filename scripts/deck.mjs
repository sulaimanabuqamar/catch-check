// Builds docs/deck.pdf (1920x1080 slides) from docs/deck/deck.html.
// Tester numbers on slide 5 (Real users and results) are read from docs/testing-anonymous.csv,
// which `npm run proof` writes from the beta database (devices opened with ?t=internal left out).
// Usage: node scripts/deck.mjs [--png <folder>]   (PNG per slide, optional)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pngArg = process.argv.indexOf("--png");
const pngDir = pngArg > 0 ? process.argv[pngArg + 1] : null;

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const testers = parseCsv(fs.readFileSync(path.join(root, "docs/testing-anonymous.csv"), "utf8"));
const md = fs.readFileSync(path.join(root, "docs/testing.md"), "utf8");
const generated = (md.match(/Generated ([^(]+?) \(UAE time\)/) || [])[1]?.split(",")[0].trim();
const n = testers.length;
const aiReading = testers.filter((t) => t.steps_reached.includes("got an AI reading")).length;
const fullCheck = testers.filter((t) => t.steps_reached.includes("got a verdict")).length;
const allIphone = testers.every((t) => /iOS/.test(t.device));
const dates = [...new Set(testers.map((t) => t.date))];
const quote = "The app is very clear and works perfectly.";
const quoted = testers.find((t) => t.what_went_wrong === quote);
// Slide 7's AI cost (AED 0.055 a check over 48 readings, 14-22 Dec 2026) was measured from the ai_request
// events' token counts with the prices in src/lib/insights.ts; it is written in docs/deck/deck.html.
if (!quoted) throw new Error("The tester quote is not in docs/testing-anonymous.csv any more.");
const day = (d) => d.replace(/ 2026$/, "");
const when = dates.length > 1 ? `between ${day(dates[0])} and ${dates.at(-1)}` : `on ${dates[0]}`;
const num = (k) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][k] ?? String(k);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const proof = {
  line: `${n} people signed up on their own ${allIphone ? "iPhones" : "phones"} ${when}. ${cap(num(aiReading))} photographed a fish and got the AI's reading, and ${num(fullCheck)} finished a full check.`,
  who: `A tester outside the team, who rated it ${quoted.rating} out of 5`,
  bars: [
    ["Signed up", n],
    ["Took a photo, got the AI's reading", aiReading],
    ["Finished a check", fullCheck],
  ],
  date: generated,
  phones: allIphone ? "own iPhones" : "own phones",
  rating: quoted.rating,
};
console.log("proof slide:", JSON.stringify(proof));
// the same numbers for presenting straight from docs/deck/deck.html (no build step needed in the hall)
fs.writeFileSync(path.join(root, "docs/deck/proof.js"), `// written by scripts/deck.mjs from docs/testing-anonymous.csv\nwindow.PROOF = ${JSON.stringify(proof)};\n`);

const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
// ?static keeps every slide on the page (without it the file opens in presenting mode).
await p.goto(pathToFileURL(path.join(root, "docs/deck/deck.html")).href + "?static", { waitUntil: "networkidle" });
// Slide 4 shows the stage video once docs/deck/stage-demo.mp4 exists; wait for it so the PDF shows its poster.
if (fs.existsSync(path.join(root, "docs/deck/stage-demo.mp4"))) {
  // the PDF shows the poster: the first frame of the video (POSTER_AT seconds picks another; needs ffmpeg)
  const poster = path.join(root, "docs/deck/stage-demo-poster.jpg");
  if (!fs.existsSync(poster)) {
    const at = process.env.POSTER_AT || "0";
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", at, "-i", path.join(root, "docs/deck/stage-demo.mp4"), "-frames:v", "1", "-q:v", "3", poster]);
    await p.reload({ waitUntil: "networkidle" });
  }
  await p.waitForSelector("#demo.has-video", { timeout: 15000 });
  console.log("slide 4: stage video found");
} else console.log("slide 4: no stage video file (docs/deck/stage-demo.mp4); the slide shows the poster if there is one");
await p.evaluate((pr) => {
  const s = document.getElementById("proof");
  s.innerHTML = s.innerHTML.replace("TESTERS", String(pr.bars[0][1])).replace("FULL", String(pr.bars[2][1])).replace("RATING", pr.rating);
  const max = pr.bars[0][1];
  s.querySelector(".funnel").innerHTML = pr.bars
    .map(([label, v]) => {
      const w = Math.max(0, (v / max) * 100);
      return `<div class="row"><div class="top"><span>${label}</span><span class="n">${v}</span></div><div class="bar"><span class="fill" style="width:${w}%"></span></div></div>`;
    })
    .join("");
}, proof);
await p.evaluate(() => document.fonts.ready);
const fonts = await p.evaluate(() => document.fonts.check('700 72px "IBM Plex Sans Arabic"'));
if (!fonts) throw new Error("IBM Plex Sans Arabic did not load.");
await p.pdf({ path: path.join(root, "docs/deck.pdf"), width: "1920px", height: "1080px", printBackground: true, preferCSSPageSize: true });
if (pngDir) {
  fs.mkdirSync(pngDir, { recursive: true });
  const slides = await p.$$("section.slide");
  for (let i = 0; i < slides.length; i++) {
    await slides[i].screenshot({ path: path.join(pngDir, `Catch Check slide ${i + 1}.png`) });
  }
  console.log(`${slides.length} PNGs -> ${pngDir}`);
}
await b.close();
console.log("docs/deck.pdf written");

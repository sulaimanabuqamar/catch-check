// Renders the still art for docs/demo-final.mp4 into .cand/final/ov: phone body and screen mask,
// captions, scrims, the story tag, the end card (from docs/testing.md) and the credits.
import fs from "node:fs";
import { chromium } from "playwright-core";

const DIR = ".cand/final";
const OV = `${DIR}/ov`;
fs.mkdirSync(OV, { recursive: true });
const meta = JSON.parse(fs.readFileSync(`${DIR}/captions.json`, "utf8"));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const font = `<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;700&display=block" rel="stylesheet">`;
const base = `html,body{margin:0;background:transparent;overflow:hidden;font-family:"IBM Plex Sans Arabic"}`;

// phone geometry (also used by demo-final-compose.mjs)
const PHONE = { w: 712, h: 1486, bez: 23, r: 80, sr: 58 };
const SW = PHONE.w - 2 * PHONE.bez;
const SH = PHONE.h - 2 * PHONE.bez;

// end card numbers come only from docs/testing.md
const md = fs.readFileSync("docs/testing.md", "utf8");
const row = (label) => {
  const m = md.match(new RegExp(`^\\| ${label.replace(/[()]/g, "\\$&")}[^|]*\\| ([^|]+) \\|`, "m"));
  return m ? m[1].trim() : null;
};
const testers = Number(row("Testers") ?? 0);
const ai = meta.ai || {};
let tests;
if (!testers) {
  tests = `<p class="big">Results pending.</p><p>Every check, answer and rating from testers goes into the beta database. <b>npm run proof</b> turns it into docs/testing.md.</p>`;
} else {
  const lines = [
    ["Testers", row("Testers")],
    ["From Al Dhafra", row("From Al Dhafra")],
    ["Fish checked", row("Fish checked")],
    ["AI length kept by the tester", row("AI length kept by the tester")],
    ["AI length within 1 cm of the final length", row("AI length within 1 cm of the final length")],
    ["Verdicts", row("Verdicts")],
    ["Average rating (1 to 5)", row("Average rating")],
  ].filter(([, v]) => v);
  tests = `<table>${lines.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table><p class="src">From docs/testing.md, ${esc((md.match(/Generated ([^b]+) by/) || [, ""])[1].trim())}</p>`;
}

const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
const shot = async (w, h, html, file) => {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<!doctype html><html><head>${font}<style>${base}${html.css}</style></head><body>${html.body}</body></html>`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(250);
  await p.screenshot({ path: `${OV}/${file}`, omitBackground: true });
};

// phone body with a see-through screen
await shot(PHONE.w, PHONE.h, {
  css: `.b{position:absolute;inset:0;border-radius:${PHONE.r}px;overflow:hidden}
        .s{position:absolute;left:${PHONE.bez}px;top:${PHONE.bez}px;width:${SW}px;height:${SH}px;border-radius:${PHONE.sr}px;box-shadow:0 0 0 60px #15191B}
        .e{position:absolute;inset:0;border-radius:${PHONE.r}px;border:2px solid #4A5458;box-sizing:border-box}`,
  body: `<div class="b"><div class="s"></div></div><div class="e"></div>`,
}, "phone.png");
// screen mask (white = screen)
await shot(SW, SH, {
  css: `body{background:#000}.m{position:absolute;inset:0;background:#fff;border-radius:${PHONE.sr}px}`,
  body: `<div class="m"></div>`,
}, "mask.png");

// scrims so white text reads over the moving water
await shot(1080, 1920, {
  css: `.t{position:absolute;left:0;right:0;top:0;height:420px;background:linear-gradient(rgba(6,28,32,.62),rgba(6,28,32,0))}
        .f{position:absolute;left:0;right:0;bottom:0;height:200px;background:linear-gradient(rgba(6,28,32,0),rgba(6,28,32,.55))}
        .l{position:absolute;left:0;right:0;bottom:46px;text-align:center;font-size:36px;font-weight:700;color:#fff}`,
  body: `<div class="t"></div><div class="f"></div><p class="l">catch-check.abuqamar.dev</p>`,
}, "scrim.png");

// captions
for (const [k, c] of meta.caps.entries()) {
  await shot(1080, 300, {
    css: `div{position:absolute;left:80px;right:80px;bottom:18px;font-size:46px;line-height:1.22;font-weight:700;color:#fff;text-align:center}`,
    body: `<div>${esc(c.text)}</div>`,
  }, `cap${k}.png`);
}

// tag on the story scenes
await shot(1080, 1920, {
  css: `p{position:absolute;left:44px;bottom:40px;margin:0;font-size:26px;font-weight:500;color:rgba(255,255,255,.82)}`,
  body: `<p>AI-generated scene</p>`,
}, "tag.png");

// end card
const card = `
  .w{position:absolute;inset:0;background:#EEF4F3;color:#0E3B43;padding:150px 96px 0}
  h1{margin:0;font-size:92px;line-height:1;font-weight:700}
  .url{margin:22px 0 0;font-size:40px;font-weight:700;color:#1F7A80}
  h2{margin:96px 0 18px;font-size:34px;font-weight:700;color:#1F7A80}
  p{margin:0 0 18px;font-size:40px;line-height:1.32}
  p.big{font-size:56px;font-weight:700}
  p.src{font-size:28px;color:#4C6B70}
  table{border-collapse:collapse;width:100%;font-size:36px}
  td{padding:10px 0;border-bottom:2px solid #D3E0DE}
  td:last-child{text-align:right;font-weight:700}
  .foot{position:absolute;left:96px;right:96px;bottom:110px;font-size:32px;line-height:1.35;color:#4C6B70}`;
const readTxt =
  ai.len != null
    ? `The AI read the hamour in the photo as <b>${esc(String(ai.len))} cm</b>. Its true length is <b>38.0 cm</b>.`
    : `The AI reading is shown on the review screen above.`;
await shot(1080, 1920, {
  css: card,
  body: `<div class="w"><h1>Catch Check</h1><p class="url">catch-check.abuqamar.dev</p>
    <h2>In this video</h2><p>${readTxt}</p><p>The photo is a composite of licensed photos laid out at a known scale, so its true length is known.</p>
    <h2>Tests with anglers</h2>${tests}
    <p class="foot">Tatweer Hackathon Edition 2, Track 1: Environment</p></div>`,
}, "endcard.png");

// credits
await shot(1080, 1920, {
  css: card + `p{font-size:34px;line-height:1.34;margin:0 0 30px}h2{margin:0 0 40px}`,
  body: `<div class="w"><h2>Credits</h2>
    <p><b>Story scenes</b> generated with Google Flow (Veo 3.1 Lite, Nano Banana 3). The man, the boat and the place are fictional. Upscaled with Real-ESRGAN.</p>
    <p><b>Deck photo</b> is a composite: "Epinephelus coioides (FDA 162)", public domain; "UW 280813" (30 cm ruler) by Unterwerk2, CC BY-SA 4.0; "Wood planks" by Amal Kumar via Poly Haven, CC0.</p>
    <p><b>Music</b> "Desert City" by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0.</p>
    <p><b>Tap sounds</b> made for this video.</p>
    <p><b>The app</b> is the live site, recorded on 14 December 2026. The AI reading, verdicts and screens are real.</p>
    <p class="src">Full list: docs/credits.md</p></div>`,
}, "credits.png");

await b.close();
console.log("art done", fs.readdirSync(OV).length, "files; testers", testers, "ai", JSON.stringify(ai.len));

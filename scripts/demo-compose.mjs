// Builds docs/demo.mp4 from the screencast frames + captions written by the recording run.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright-core";

const DIR = ".cand/demo";
const meta = JSON.parse(fs.readFileSync(`${DIR}/captions.json`, "utf8"));
const frames = meta.frames;
const start = frames[0].ts; // video t=0
const off = meta.t0 - start; // caption times are relative to t0
const total = meta.end + off;

// 1. phone video from screencast frames (each frame held until the next one)
let list = "";
for (let k = 0; k < frames.length; k++) {
  const d =
    (k + 1 < frames.length ? frames[k + 1].ts : start + total) - frames[k].ts;
  list += `file 'frames/${String(frames[k].i).padStart(5, "0")}.jpg'\nduration ${Math.max(d, 0.001).toFixed(3)}\n`;
}
list += `file 'frames/${String(frames[frames.length - 1].i).padStart(5, "0")}.jpg'\n`;
fs.writeFileSync(`${DIR}/frames.txt`, list);

// 2. overlay art in the app's look (IBM Plex Sans Arabic, ink on foam)
const PH = { x: 207, y: 330, w: 666, h: 1440 };
const font = `<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;700&display=block" rel="stylesheet">`;
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.setContent(`<!doctype html><html><head>${font}<style>
  html,body{margin:0;width:1080px;height:1920px;background:transparent;overflow:hidden;font-family:"IBM Plex Sans Arabic"}
  .hole{position:absolute;left:${PH.x - 3}px;top:${PH.y - 3}px;width:${PH.w}px;height:${PH.h}px;border:3px solid #D3E0DE;border-radius:46px;box-shadow:0 0 0 3000px #EEF4F3}
  .link{position:absolute;left:0;right:0;top:1808px;text-align:center;font-size:34px;font-weight:700;color:#1F7A80}
</style></head><body><div class="hole"></div><p class="link">catch-check.abuqamar.dev</p></body></html>`);
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(500);
await p.screenshot({ path: `${DIR}/frame.png`, omitBackground: true });

await p.setViewportSize({ width: 1080, height: 300 });
const caps = meta.caps.map((c, k) => ({ ...c, file: `${DIR}/cap${k}.png` }));
for (const c of caps) {
  await p.setContent(`<!doctype html><html><head>${font}<style>
    html,body{margin:0;width:1080px;height:300px;background:transparent;font-family:"IBM Plex Sans Arabic"}
    div{position:absolute;left:90px;right:90px;bottom:24px;font-size:46px;line-height:1.25;font-weight:700;color:#0E3B43;text-align:center}
  </style></head><body><div>${c.text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</div></body></html>`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  await p.screenshot({ path: c.file, omitBackground: true });
}
await b.close();

// 3. compose: foam background, phone, frame, captions (each until the next one starts)
const inputs = [
  "-f",
  "lavfi",
  "-i",
  `color=c=0xEEF4F3:s=1080x1920:r=30:d=${total.toFixed(2)}`,
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  `${DIR}/frames.txt`,
  "-loop",
  "1",
  "-t",
  total.toFixed(2),
  "-i",
  `${DIR}/frame.png`,
];
for (const c of caps)
  inputs.push("-loop", "1", "-t", total.toFixed(2), "-i", c.file);
let fc = `[1:v]scale=${PH.w}:${PH.h}:flags=lanczos,fps=30,setpts=PTS-STARTPTS[ph];[0:v][ph]overlay=${PH.x}:${PH.y}:eof_action=repeat[a0];[a0][2:v]overlay=0:0:shortest=0[b0]`;
let last = "b0";
caps.forEach((c, k) => {
  const s = Math.max(0, c.t + off);
  const e = k + 1 < caps.length ? caps[k + 1].t + off : total;
  fc += `;[${last}][${k + 3}:v]overlay=0:30:enable='between(t,${s.toFixed(2)},${(e - 0.05).toFixed(2)})'[c${k}]`;
  last = `c${k}`;
});
execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    ...inputs,
    "-filter_complex",
    fc,
    "-map",
    `[${last}]`,
    "-t",
    total.toFixed(2),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "22",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "docs/demo.mp4",
  ],
  { stdio: "inherit" },
);
const st = fs.statSync("docs/demo.mp4");
console.log(
  "docs/demo.mp4",
  (st.size / 1e6).toFixed(1),
  "MB,",
  total.toFixed(1),
  "s,",
  frames.length,
  "frames",
);

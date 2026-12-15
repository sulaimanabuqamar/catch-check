// Builds docs/demo-final.mp4, the voice-over video: Pavo AI story scenes and the live app, one phone at a
// time, each shown while the voice talks about it. One subtitle phrase at a time, timed to the voice.
// Needs: the voice — a recording named in scripts/demo-v2-voice-human.json (cfg.voiceHuman), or .cand/v2/voice.json + wavs (scripts/demo-v2-voice.py), .cand/v2/meta.json + frames
// (scripts/demo-v2-record.mjs), the Pavo clips named in SCENES, .cand/music/Desert City.mp3, Chrome, ffmpeg.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright-core";

const D = ".cand/v2";
const OV = `${D}/ov`;
const SEG = `${D}/seg`;
fs.mkdirSync(OV, { recursive: true });
fs.rmSync(SEG, { recursive: true, force: true });
fs.mkdirSync(SEG, { recursive: true });
const run = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
const enc = ["-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", "30", "-an"];
const T = (x) => x.toFixed(3);

const voice = JSON.parse(fs.readFileSync(`${D}/voice.json`, "utf8"));
const meta = JSON.parse(fs.readFileSync(`${D}/meta.json`, "utf8"));
const cfg = JSON.parse(fs.readFileSync("scripts/demo-v2-scenes.json", "utf8"));
const LEAD = 0.35; // picture before the first word of each scene

// ---------- timing ----------
// With a recorded voice-over (cfg.voiceHuman), every phrase sits where it is spoken in the recording
// and each scene starts just before its first phrase. Otherwise (Kokoro), scenes last as long as their phrases.
const human = cfg.voiceHuman ? JSON.parse(fs.readFileSync(cfg.voiceHuman, "utf8")) : null;
let t = 0;
const timed = human
  ? (() => {
      const hp = human.phrases;
      fs.mkdirSync(`${D}/voice-human`, { recursive: true });
      const firstOf = (si) => hp.find((p) => p.scene === si);
      const lastOf = (si) => [...hp].reverse().find((p) => p.scene === si);
      const starts = cfg.scenes.map((_, si) => (si === 0 ? 0 : Math.max(lastOf(si - 1).end + 0.05, firstOf(si).start - LEAD)));
      const endLast = lastOf(cfg.scenes.length - 1).end + (cfg.endHold ?? 2.0);
      return cfg.scenes.map((s, si) => {
        const start = starts[si];
        const end = si + 1 < cfg.scenes.length ? starts[si + 1] : endLast;
        const phrases = hp
          .map((p, i) => ({ ...p, i }))
          .filter((p) => p.scene === si)
          .map((p) => {
            // a cut of the phrase from the recording, used only to check sync in the finished video
            const file = `${D}/voice-human/p${String(p.i).padStart(2, "0")}.wav`;
            execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", T(Math.max(0, p.start - 0.03)), "-to", T(p.end + 0.03), "-i", human.file, "-ac", "1", "-ar", "48000", file]);
            const next = hp[p.i + 1];
            return { text: p.text, file, at: p.start, dur: p.end - p.start, gap: next ? Math.min(0.2, next.start - p.end) : 0.2 };
          });
        return { ...s, start, dur: end - start, phrases };
      });
    })()
  : null;
const scenes = timed ?? cfg.scenes.map((s, si) => {
  const ph = voice.filter((v) => v.scene === si);
  const start = t;
  let at = start + LEAD;
  const phrases = ph.map((p) => {
    const o = { ...p, at };
    at += p.dur + p.gap;
    return o;
  });
  const dur = Math.max(at - start, s.min ?? 0) + (s.extra ?? 0);
  t += dur;
  return { ...s, start, dur, phrases };
});
if (timed) t = timed[timed.length - 1].start + timed[timed.length - 1].dur;
const TOTAL = t;
console.log("total", T(TOTAL), scenes.map((s) => `${s.kind}:${s.dur.toFixed(1)}`).join(" "));

// ---------- art: subtitles, phone body, end card ----------
const font = `<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;700&display=block" rel="stylesheet">`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const PH = { w: 748, h: 1560, bez: 23, r: 86, sr: 62 }; // phone filling the frame above the subtitle line
const SW = PH.w - 2 * PH.bez, SH = PH.h - 2 * PH.bez;
const b = await chromium.launch({ channel: "chrome" });
const pg = await b.newPage();
const shot = async (w, h, css, body, file) => {
  await pg.setViewportSize({ width: w, height: h });
  await pg.setContent(`<!doctype html><html><head>${font}<style>html,body{margin:0;background:transparent;overflow:hidden;font-family:"IBM Plex Sans Arabic"}${css}</style></head><body>${body}</body></html>`);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path: `${OV}/${file}`, omitBackground: true });
};
const subs = [];
for (const s of scenes)
  for (const p of s.phrases) {
    const file = `sub${subs.length}.png`;
    await shot(1080, 260, `p{position:absolute;left:40px;right:40px;bottom:30px;margin:0;text-align:center;font-size:56px;line-height:1.15;font-weight:700;color:#fff;-webkit-text-stroke:0}`, `<p>${esc(p.text)}</p>`, file);
    subs.push({ file, at: p.at, end: p.at + p.dur + Math.min(p.gap, 0.2) });
  }
await shot(1080, 1920, `.t{position:absolute;left:0;right:0;bottom:0;height:520px;background:linear-gradient(rgba(5,24,28,0),rgba(5,24,28,.78))}`, `<div class="t"></div>`, "scrim.png");
await shot(PH.w, PH.h, `.b{position:absolute;inset:0;border-radius:${PH.r}px;overflow:hidden}.s{position:absolute;left:${PH.bez}px;top:${PH.bez}px;width:${SW}px;height:${SH}px;border-radius:${PH.sr}px;box-shadow:0 0 0 80px #15191B}.e{position:absolute;inset:0;border-radius:${PH.r}px;border:2px solid #4A5458;box-sizing:border-box}`, `<div class="b"><div class="s"></div></div><div class="e"></div>`, "phone.png");
await shot(SW, SH, `body{background:#000}.m{position:absolute;inset:0;background:#fff;border-radius:${PH.sr}px}`, `<div class="m"></div>`, "mask.png");
await shot(1080, 1920, `.w{position:absolute;inset:0;background:#0E3B43;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 96px 360px}h1{margin:0;font-size:128px;line-height:1;font-weight:700}.g{margin:30px 0 0;font-size:52px;font-weight:500;color:#D7ECEA}.u{margin:84px 0 0;font-size:44px;font-weight:700;color:#9FD4D2}.n{margin:30px 0 0;font-size:32px;line-height:1.4;color:#B9D3D1;max-width:820px}`, `<div class="w"><h1>Catch Check</h1><p class="g">Know before you keep.</p><p class="u">catch-check.abuqamar.dev</p><p class="n">8 people outside the team signed up<br>on iPhone on 15 Dec 2026.</p></div>`, "end.png");
await shot(1080, 1920, `.w{position:absolute;inset:0;background:#EEF4F3;color:#0E3B43;padding:170px 96px 0}h2{margin:0 0 52px;font-size:64px;line-height:1;color:#0E3B43}p{margin:0 0 30px;font-size:33px;line-height:1.38}.s{font-size:27px;color:#4C6B70;margin-top:44px}`, `<div class="w"><h2>Credits</h2>
  <p>Team Celestial. Tatweer Hackathon Edition 2, Track 1: Environment.</p>
  <p>Voice-over recorded by the team.</p>
  <p>Music: "Desert City" and "Ancient Rite" by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0.</p>
  <p>Story scenes generated with Pavo AI (Agnes Video 2.5 Flash). The man, the boat and the place are fictional.</p>
  <p>App screens recorded live on 14 December 2026. The AI's reading and the verdict are real. The fish photo is a public domain hamour photo from the US FDA on "Wood planks" by Amal Kumar via Poly Haven.</p>
  <p>Fines: UAE Cabinet Resolution No. 120 of 2023 and Gulf News. Size limits: Ministerial Decree 580 of 2015.</p>
  <p class="s">Full list with links: docs/credits.md</p></div>`, "credits.png");
await b.close();

// ---------- background for the phone scenes: a blurred still of the boat ----------
run(["-ss", String(cfg.bgAt ?? 2), "-i", cfg.bgClip, "-frames:v", "1", "-vf", "scale=540:960,gblur=sigma=16,scale=1080:1920,eq=brightness=-0.06:saturation=0.85", `${OV}/bg.png`]);

// ---------- one segment per scene ----------
const recFrames = meta.frames;
const recFrames2 = meta.frames2;
const t0 = meta.t0;
function frameList(frames, from, to, dur, name, base = t0, dir = "frames") {
  // frames between rec time from..to (seconds after the recording's t0), played in real time, last one held to fill dur
  const sel = frames.filter((f) => f.ts - base >= from && f.ts - base <= to);
  let list = "";
  let used = 0;
  sel.forEach((f, k) => {
    let d = k + 1 < sel.length ? sel[k + 1].ts - f.ts : 0;
    if (k + 1 === sel.length || used + d > dur) d = Math.max(dur - used, 0.04);
    if (used >= dur) return;
    used += d;
    list += `file '${dir}/${String(f.i).padStart(5, "0")}.jpg'\nduration ${T(d)}\n`;
  });
  list += `file '${dir}/${String(sel[sel.length - 1].i).padStart(5, "0")}.jpg'\n`;
  fs.writeFileSync(`${D}/${name}.txt`, list);
  return `${D}/${name}.txt`;
}
const segs = [];
for (const [k, s] of scenes.entries()) {
  const out = `${SEG}/${String(k).padStart(2, "0")}.mp4`;
  if (s.kind === "clip") {
    const sp = s.speed ?? 1; // < 1 plays the scene slower
    run(["-ss", String(s.from), "-t", T(s.dur * sp + 0.2), "-i", s.file,
      "-vf", `setpts=PTS/${sp},scale=1080:1920:flags=lanczos,unsharp=5:5:0.6,${sp < 1 ? "minterpolate=fps=30:mi_mode=blend" : "fps=30"},tpad=stop_mode=clone:stop_duration=${T(s.dur)},trim=duration=${T(s.dur)},setsar=1`,
      ...enc, out]);
  } else if (s.kind === "app") {
    let list;
    if (s.dir) {
      const m2 = JSON.parse(fs.readFileSync(`${s.dir}/meta.json`, "utf8"));
      list = frameList(m2.frames, s.from, s.to, s.dur, `list${k}`, m2.t0, `../${s.dir.split("/").pop()}/frames`);
    } else list = frameList(s.part === 2 ? recFrames2 : recFrames, s.from, s.to, s.dur, `list${k}`);
    const px = (1080 - PH.w) / 2, py = 36;
    run(["-loop", "1", "-t", T(s.dur), "-i", `${OV}/bg.png`, "-f", "concat", "-safe", "0", "-i", list,
      "-loop", "1", "-t", T(s.dur), "-i", `${OV}/mask.png`, "-loop", "1", "-t", T(s.dur), "-i", `${OV}/phone.png`,
      "-filter_complex",
      `[1]scale=${SW}:${SH}:flags=lanczos,fps=30,format=rgba[s0];[2]format=gray[m];[s0][m]alphamerge[s];[0][s]overlay=${px + PH.bez}:${py + PH.bez}:shortest=1[a];[a][3]overlay=${px}:${py},trim=duration=${T(s.dur)},setsar=1[v]`,
      "-map", "[v]", ...enc, out]);
  } else if (s.kind === "card") {
    const dur = s.dur;
    run(["-loop", "1", "-t", T(dur), "-i", `${OV}/end.png`, "-vf", "fps=30,format=yuv420p,setsar=1", ...enc, out]);
  }
  segs.push(out);
}
// credits after the voice ends
// credits run to the end of the recording when it is longer
const CR = human ? Math.max(cfg.credits ?? 3.5, human.duration - TOTAL) : cfg.credits ?? 3.5;
run(["-loop", "1", "-t", T(CR), "-i", `${OV}/credits.png`, "-vf", "fps=30,format=yuv420p,setsar=1,fade=t=out:st=" + T(CR - 0.6) + ":d=0.6", ...enc, `${SEG}/99.mp4`]);
segs.push(`${SEG}/99.mp4`);
fs.writeFileSync(`${D}/segs.txt`, segs.map((s) => `file '${s.replace(D + "/", "")}'`).join("\n") + "\n");
const ALL = TOTAL + CR;

// ---------- subtitles + scrim over the joined picture ----------
const subIn = [];
subs.forEach((s) => subIn.push("-loop", "1", "-t", T(ALL), "-i", `${OV}/${s.file}`));
let fc = `[0]setsar=1[b0];[b0][1]overlay=0:0:enable='lt(t,${T(TOTAL - scenes[scenes.length - 1].dur)})'[v0]`;
let last = "v0";
subs.forEach((s, i) => {
  fc += `;[${last}][${i + 2}]overlay=0:1600:enable='between(t,${T(s.at)},${T(s.end)})'[u${i}]`;
  last = `u${i}`;
});
fc += `;[${last}]fade=t=in:st=0:d=0.5[vout]`;
run(["-f", "concat", "-safe", "0", "-i", `${D}/segs.txt`, "-loop", "1", "-t", T(ALL), "-i", `${OV}/scrim.png`, ...subIn,
  "-filter_complex", fc, "-map", "[vout]", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30", "-t", T(ALL), `${D}/picture.mp4`]);

// ---------- sound: built sample-exact in Python (scripts/demo-v2-sound.py), then checked ----------
fs.writeFileSync(`${D}/timeline.json`, JSON.stringify({ ALL, musicFrom: cfg.musicFrom ?? 0, voiceTrack: human ? human.file : null, scenes: scenes.map(({ phrases, ...s }) => ({ ...s, voice: phrases.map((p) => ({ at: p.at, file: p.file, text: p.text, dur: p.dur })) })) }, null, 1));
const PY = `${process.env.HOME}/tools/kokoro/venv/bin/python`;
execFileSync(PY, ["scripts/demo-v2-sound.py", "build"], { stdio: "inherit" });
run(["-i", `${D}/picture.mp4`, "-i", `${D}/sound.wav`, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", "docs/demo-final.mp4"]);
const st = fs.statSync("docs/demo-final.mp4");
console.log("docs/demo-final.mp4", (st.size / 1e6).toFixed(1), "MB,", T(ALL), "s");
execFileSync(PY, ["scripts/demo-v2-sound.py", "check", "docs/demo-final.mp4"], { stdio: "inherit" });

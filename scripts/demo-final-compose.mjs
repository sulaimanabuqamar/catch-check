// Builds docs/demo-final.mp4: story scenes (Real-ESRGAN upscaled), push in to a phone over the blurred boat,
// the live-app recording with captions, end card and credits. Sound: the scenes' own audio, then music and taps.
// Needs: .cand/up/out/c1..c3 (upscaled frames), .cand/story/*.mp4 (audio), .cand/final (recording + art),
// .cand/music/Desert City.mp3. Run node scripts/demo-final-art.mjs first.
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const DIR = ".cand/final";
const OV = `${DIR}/ov`;
const UP = ".cand/up/out";
const ST = ".cand/story";
const run = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
const enc = ["-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-r", "30"];

// ---------- 1. story: c1 (first 1.5 s, slowed to 0.6x with a slow push in), c2, c3 ----------
const C1 = 1.5 / 0.6;
const STORY = C1 + 8 + 8;
if (!process.argv.includes("--skip-story")) {
  run([
    "-framerate", "24", "-i", `${UP}/c1/%04d.jpg`,
    "-framerate", "24", "-i", `${UP}/c2/%04d.jpg`,
    "-framerate", "24", "-i", `${UP}/c3/%04d.jpg`,
    "-loop", "1", "-t", STORY.toFixed(3), "-i", `${OV}/tag.png`,
    "-filter_complex",
    [
      `[0]zoompan=z='1+0.07*on/36':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x1920:fps=24,setpts=PTS/0.6,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:vsbmc=1,trim=duration=${C1.toFixed(3)},fade=t=in:st=0:d=0.7[a]`,
      `[1]scale=1080:1920:flags=lanczos,framerate=fps=30,trim=duration=8[b]`,
      `[2]scale=1080:1920:flags=lanczos,framerate=fps=30,trim=duration=8[c]`,
      `[a][b][c]concat=n=3:v=1:a=0,setsar=1[v]`,
      `[v][3]overlay=0:0:shortest=1[o]`,
    ].join(";"),
    "-map", "[o]", ...enc, "-t", STORY.toFixed(3), `${DIR}/story.mp4`,
  ]);
  console.log("story done");
}

// ---------- 2. app recording timeline ----------
const meta = JSON.parse(fs.readFileSync(`${DIR}/captions.json`, "utf8"));
// start on the first screen of the app (the frames before it are the blank page loading)
const lead = meta.t0 + meta.caps[0].t - 0.1;
const frames = meta.frames.filter((f) => f.ts >= lead);
const start = frames[0].ts;
const off = meta.t0 - start;
const A = meta.end + off;
let list = "";
for (let k = 0; k < frames.length; k++) {
  const d = (k + 1 < frames.length ? frames[k + 1].ts : start + A) - frames[k].ts;
  list += `file 'frames/${String(frames[k].i).padStart(5, "0")}.jpg'\nduration ${Math.max(d, 0.001).toFixed(3)}\n`;
}
list += `file 'frames/${String(frames[frames.length - 1].i).padStart(5, "0")}.jpg'\n`;
fs.writeFileSync(`${DIR}/frames.txt`, list);

const TR = 1.8; // push in to the phone
const E = 8; // end card
const C = 8; // credits
const SEG = TR + A + E + C;
const T = (x) => x.toFixed(3);

// phone motion: from his phone in the last scene (518,660) to centre (540,1043), smoothstep over 1.5 s
const e = `(st(0,clip((t-0.15)/1.5,0,1))*0+ld(0)*ld(0)*(3-2*ld(0)))`;
const S = `(0.13+0.87*${e})`;
const CX = `(518+22*${e})`;
const CY = `(660+383*${e})`;

const inputs = [
  // 0: blurred drifting boat: last 3 s of c3, played backwards then forwards, looped
  "-framerate", "24", "-start_number", "121", "-i", `${UP}/c3/%04d.jpg`,
  // 1: sharp last frame of c3 (bridges the cut)
  "-loop", "1", "-t", T(1.2), "-i", `${UP}/c3/0192.jpg`,
  // 2: app screen
  "-f", "concat", "-safe", "0", "-i", `${DIR}/frames.txt`,
  // 3: phone body
  "-loop", "1", "-t", T(TR + A + 0.7), "-i", `${OV}/phone.png`,
  // 4: scrims + link
  "-loop", "1", "-t", T(SEG), "-i", `${OV}/scrim.png`,
  // 5, 6: end card, credits
  "-loop", "1", "-t", T(SEG), "-i", `${OV}/endcard.png`,
  "-loop", "1", "-t", T(SEG), "-i", `${OV}/credits.png`,
];
const caps = meta.caps;
caps.forEach((c, k) => inputs.push("-loop", "1", "-t", T(SEG), "-i", `${OV}/cap${k}.png`));
const MASK = 7 + caps.length;
inputs.push("-loop", "1", "-t", T(SEG), "-i", `${OV}/mask.png`);

const fc = [
  `[0]scale=540:960,split[f0][f1];[f0]reverse[rv];[rv][f1]concat=n=2:v=1:a=0,loop=loop=-1:size=144,setpts=N/24/TB,fps=30,trim=duration=${T(SEG)},gblur=sigma=14,scale=1200:2134,crop=1080:1920:x='60+50*sin(t/7)':y='107+80*sin(t/9)',eq=brightness=-0.05:saturation=0.9,setsar=1[bg]`,
  `[1]scale=w='1080*(1+0.11*min(t,1))':h='1920*(1+0.11*min(t,1))':eval=frame,format=rgba,fade=t=out:st=0.15:d=0.85:alpha=1[sharp]`,
  `[bg][sharp]overlay=x='(1080-w)/2':y='(1920-h)/2':eof_action=pass[b1]`,
  `[2]scale=666:1440:flags=lanczos,fps=30,setpts=PTS-STARTPTS,tpad=start_duration=${T(TR)}:start_mode=clone:stop_duration=1:stop_mode=clone,format=rgba[scr0];[${MASK}]format=gray[mk];[scr0][mk]alphamerge,fade=t=in:st=0:d=0.3:alpha=1,fade=t=out:st=${T(TR + A)}:d=0.6:alpha=1,scale=w='trunc(666*${S}/2)*2':h='trunc(1440*${S}/2)*2':eval=frame[scr]`,
  `[3]format=rgba,fade=t=in:st=0:d=0.3:alpha=1,fade=t=out:st=${T(TR + A)}:d=0.6:alpha=1,scale=w='trunc(712*${S}/2)*2':h='trunc(1486*${S}/2)*2':eval=frame[body]`,
  `[b1][scr]overlay=x='${CX}-w/2':y='${CY}-h/2':eof_action=pass[b2]`,
  `[b2][body]overlay=x='${CX}-w/2':y='${CY}-h/2':eof_action=pass[b3]`,
  `[4]format=rgba,fade=t=in:st=1.2:d=0.6:alpha=1[scrim]`,
  `[b3][scrim]overlay=0:0[b4]`,
];
let last = "b4";
caps.forEach((c, k) => {
  const s = Math.max(TR - 0.1, c.t + off + TR);
  const en = k + 1 < caps.length ? caps[k + 1].t + off + TR : TR + A;
  fc.push(`[${last}][${k + 7}]overlay=0:24:enable='between(t,${T(s)},${T(en - 0.05)})'[c${k}]`);
  last = `c${k}`;
});
fc.push(`[5]format=rgba,fade=t=in:st=${T(TR + A)}:d=0.6:alpha=1[end]`);
fc.push(`[${last}][end]overlay=0:0[e1]`);
fc.push(`[6]format=rgba,fade=t=in:st=${T(TR + A + E)}:d=0.6:alpha=1[cr]`);
fc.push(`[e1][cr]overlay=0:0,fade=t=out:st=${T(SEG - 0.8)}:d=0.8[out]`);
if (!process.argv.includes("--skip-app")) {
  run([...inputs, "-filter_complex", fc.join(";"), "-map", "[out]", ...enc, "-t", T(SEG), `${DIR}/app.mp4`]);
  console.log("app done");
}

// ---------- 3. sound ----------
const TOTAL = STORY + SEG;
const taps = meta.taps.map((t) => STORY + TR + t + off).filter((t) => t > STORY + TR - 0.2 && t < STORY + TR + A);
const aIn = [
  "-i", `${ST}/c1-take3.mp4`, "-i", `${ST}/c2-lift.mp4`, "-i", `${ST}/c3-deck.mp4`,
  "-i", ".cand/music/Desert City.mp3", "-i", ".cand/music/Desert City.mp3",
  "-f", "lavfi", "-t", "0.09", "-i", "aevalsrc=0.55*sin(2*PI*1750*t)*exp(-t*95)+0.3*sin(2*PI*880*t)*exp(-t*70):s=48000:c=stereo",
];
const afc = [
  `[0:a]atrim=0:1.5,asetpts=PTS-STARTPTS,atempo=0.6,afade=t=in:d=0.7,aresample=48000[s1]`,
  `[1:a]atrim=0:8,asetpts=PTS-STARTPTS,aresample=48000[s2]`,
  `[2:a]atrim=0:8,asetpts=PTS-STARTPTS,aresample=48000,afade=t=out:st=7:d=1[s3]`,
  `[s1][s2][s3]concat=n=3:v=0:a=1,aformat=channel_layouts=stereo,volume=1.8,apad=whole_dur=${T(TOTAL)}[story]`,
  `[3:a]aresample=48000,asetpts=PTS-STARTPTS[m1];[4:a]aresample=48000,atrim=start=20,asetpts=PTS-STARTPTS[m2]`,
  `[m1][m2]acrossfade=d=5,atrim=0:${T(SEG + 1)},afade=t=in:d=2,volume=0.36,adelay=${Math.round((STORY - 1) * 1000)}:all=1,afade=t=out:st=${T(TOTAL - 3)}:d=3,apad=whole_dur=${T(TOTAL)}[mus]`,
  `[5:a]asplit=${taps.length}${taps.map((_, i) => `[k${i}]`).join("")}`,
  ...taps.map((t, i) => `[k${i}]adelay=${Math.round(t * 1000)}:all=1,apad=whole_dur=${T(TOTAL)}[d${i}]`),
  `${taps.map((_, i) => `[d${i}]`).join("")}amix=inputs=${taps.length}:normalize=0,volume=0.35[clk]`,
  `[story][mus][clk]amix=inputs=3:normalize=0,atrim=0:${T(TOTAL)},alimiter=limit=0.95[aout]`,
];
run([...aIn, "-filter_complex", afc.join(";"), "-map", "[aout]", "-c:a", "pcm_s16le", `${DIR}/sound.wav`]);
console.log("sound done");

// ---------- 4. join ----------
fs.writeFileSync(`${DIR}/parts.txt`, `file 'story.mp4'\nfile 'app.mp4'\n`);
run(["-f", "concat", "-safe", "0", "-i", `${DIR}/parts.txt`, "-i", `${DIR}/sound.wav`, "-map", "0:v", "-map", "1:a",
  "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", "docs/demo-final.mp4"]);
const st = fs.statSync("docs/demo-final.mp4");
console.log("docs/demo-final.mp4", (st.size / 1e6).toFixed(1), "MB,", TOTAL.toFixed(1), "s; story", STORY, "app", A.toFixed(1), "taps", taps.length);

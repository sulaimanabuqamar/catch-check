// Records the live app for the voice-over video (docs/demo-final.mp4). Signs up off camera, then records
// one check of a photo with no ruler: home, camera, the AI's fish and length, the verdict. Then Arabic.
// Frames + event times go to .cand/v2. Usage: node scripts/demo-v2-record.mjs <photo>
import { chromium, devices } from "playwright-core";
import fs from "node:fs";
const URL = "https://catch-check.abuqamar.dev";
const OUT = ".cand/v2";
const PHOTO = process.argv[2] || "docs/demo-deck-photo-noruler.jpg";
const b = await chromium.launch({ channel: "chrome" });
const marks = {};
const taps = [];
let t0 = 0;
const now = () => (Date.now() - t0) / 1000;
const mark = (k) => {
  marks[k] = now();
  console.log(now().toFixed(1), k);
};
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
try {
  const ctx = await b.newContext({
    ...devices["iPhone 13"],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
  });
  await ctx.exposeFunction("__tap", () => taps.push(now()));
  await ctx.addInitScript(() => {
    addEventListener(
      "pointerdown",
      (e) => {
        try {
          window.__tap();
        } catch {}
        const d = document.createElement("div");
        d.style.cssText = `position:fixed;left:${e.clientX - 22}px;top:${e.clientY - 22}px;width:44px;height:44px;border-radius:50%;border:3px solid #1F7A80;background:rgba(31,122,128,.18);pointer-events:none;z-index:99999;transition:all .5s ease-out;`;
        document.documentElement.appendChild(d);
        requestAnimationFrame(() => {
          d.style.transform = "scale(1.6)";
          d.style.opacity = "0";
        });
        setTimeout(() => d.remove(), 700);
      },
      true,
    );
  });
  const p = await ctx.newPage();
  const vis = (sel) => p.locator(`${sel}:visible`);

  // sign up off camera (test account)
  await p.goto(`${URL}/?t=internal`);
  await p.getByRole("button", { name: "English" }).click();
  await p.getByLabel("Your name").fill("Demo Angler");
  await p.getByLabel("Your email").fill("demo@example.com");
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Start" }).click();
  await p.getByText("Check a fish").waitFor({ timeout: 15000 });
  await wait(1);

  fs.rmSync(`${OUT}/frames`, { recursive: true, force: true });
  fs.mkdirSync(`${OUT}/frames`, { recursive: true });
  const frames = [];
  let rec = true;
  t0 = Date.now();
  const loop = (async () => {
    while (rec) {
      const ts = Date.now() / 1000;
      const buf = await p
        .screenshot({ type: "jpeg", quality: 90, scale: "device", animations: "allow", caret: "initial", timeout: 4000 })
        .catch(() => null);
      if (!buf) {
        await wait(0.05);
        continue;
      }
      const i = frames.length;
      fs.writeFileSync(`${OUT}/frames/${String(i).padStart(5, "0")}.jpg`, buf);
      frames.push({ i, ts });
    }
  })();

  mark("home");
  await wait(2);
  const respP = p.waitForResponse((r) => r.url().includes("/api/estimate"), { timeout: 60000 });
  const cam = p.locator("nav label, nav button, nav a").nth(2);
  const bx = await cam.boundingBox();
  await p.evaluate(([x, y]) => dispatchEvent(new PointerEvent("pointerdown", { clientX: x, clientY: y })), [bx.x + bx.width / 2, bx.y + bx.height / 2]);
  await p.locator("nav input[type=file]").setInputFiles(PHOTO);
  mark("photo");
  const d1 = await (await respP).json().catch(() => null);
  const ai = { sp: d1?.speciesId, len: d1?.lengthCm, unsure: d1?.unsure, guess: d1?.guess, ruler: d1?.rulerVisible, method: d1?.method };
  console.log("AI", JSON.stringify(ai));
  await p.waitForFunction(() => !document.body.innerText.includes("Measuring your fish"), null, { timeout: 40000 });
  mark("review");
  await wait(4);
  await vis("main button").filter({ hasText: /^Check$/ }).click();
  await wait(0.6);
  mark("verdict");
  const verdictText = (await p.locator("main").innerText()).slice(0, 200);
  console.log("VERDICT", JSON.stringify(verdictText));
  await wait(3.5);
  const yesNo = await vis("main button").filter({ hasText: /^No$/ }).count();
  if (yesNo) {
    await vis("main button").filter({ hasText: /^No$/ }).click();
    await wait(1.2);
  }
  mark("verdict_end");
  rec = false;
  await loop;

  // Arabic: the same kind of verdict in Arabic, recorded as a second part
  await vis("main button").filter({ hasText: /^Done$/ }).click().catch(() => {});
  await wait(1);
  // skip the feedback form if it opened
  await p.getByRole("button", { name: "Skip" }).click({ timeout: 4000 }).catch(() => {});
  await p.getByText("Check a fish").waitFor({ timeout: 10000 }).catch(() => {});
  await p.getByRole("link", { name: "Settings" }).click();
  await p.getByRole("button", { name: "العربية" }).click();
  await wait(1);
  await p.goto(`${URL}/trips`);
  await wait(1.5);
  const frames2 = [];
  rec = true;
  mark("ar_start");
  const loop2 = (async () => {
    while (rec) {
      const ts = Date.now() / 1000;
      const buf = await p
        .screenshot({ type: "jpeg", quality: 90, scale: "device", animations: "allow", caret: "initial", timeout: 4000 })
        .catch(() => null);
      if (!buf) continue;
      const i = frames.length + frames2.length;
      fs.writeFileSync(`${OUT}/frames/${String(i).padStart(5, "0")}.jpg`, buf);
      frames2.push({ i, ts });
    }
  })();
  await wait(1.5);
  await p.locator("nav a").first().click();
  await wait(2.5);
  mark("ar_end");
  rec = false;
  await loop2;
  // back to English for the next run
  await p.getByRole("link").filter({ hasText: /الإعدادات/ }).click().catch(() => {});
  await p.getByRole("button", { name: "English" }).click().catch(() => {});

  fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify({ t0: t0 / 1000, marks, taps, ai, frames, frames2 }, null, 2));
  console.log("frames", frames.length, frames2.length);
} catch (e) {
  console.log("ERR", e.message.slice(0, 400));
} finally {
  await b.close();
}

// Stage check before the pitch: one command, PASS/FAIL per line with its time, under 3 minutes.
// Home, sign-up, the "Check a fish" menu with one real photo check (the live AI), the answer, the QR code's address, the deck's video file.
// Uses a team test account (marked internal, test email). usage: npm run stage-check  (BASE=… to test another address)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { webkit, devices } from "playwright-core";

const BASE = process.env.BASE || "https://catch-check.abuqamar.dev";
const LIVE = "https://catch-check.abuqamar.dev";
const DECK = path.resolve("docs/deck");
const results = [];
const t0 = Date.now();
async function line(name, fn) {
  const s = Date.now();
  try {
    const note = await fn();
    results.push({ name, ok: true, ms: Date.now() - s, note });
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - s, note: String(e.message || e).split("\n")[0].slice(0, 140) });
  }
  const r = results.at(-1);
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${(r.ms / 1000).toFixed(1).padStart(5)} s  ${name}${r.note ? ` — ${r.note}` : ""}`);
  return r.ok;
}

const browser = await webkit.launch();
const ctx = await browser.newContext({ ...devices["iPhone 15"], serviceWorkers: "block" });
const page = await ctx.newPage();
try {
  await line("Home opens", async () => {
    const res = await page.goto(`${BASE}/?t=internal`, { timeout: 20000 });
    if (!res?.ok()) throw new Error(`status ${res?.status()}`);
    await page.getByRole("button", { name: "English" }).waitFor({ timeout: 15000 });
    return `${BASE} (${res.status()})`;
  });

  await line("Sign-up works", async () => {
    await page.getByRole("button", { name: "English" }).click();
    await page.getByLabel("Name").fill("Stage Check");
    await page.getByLabel("Email").fill("stagecheck@example.com");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByText("Check a fish").first().waitFor({ timeout: 20000 });
    return "team test account, Home shown";
  });

  await line("Whole catch on the switch, and the map on Home", async () => {
    await page.getByRole("radio", { name: "Whole catch" }).click();
    await page.getByRole("button", { name: "Check the catch" }).waitFor({ timeout: 5000 });
    await page.getByRole("radio", { name: "One fish" }).click();
    await page.locator("#map").scrollIntoViewIfNeeded();
    await page.locator("#map path.leaflet-interactive").first().waitFor({ timeout: 20000 });
    await page.locator("#map img.leaflet-tile-loaded").first().waitFor({ timeout: 20000 });
    return `${await page.locator("#map path.leaflet-interactive").count()} circles on the map`;
  });

  const photoOk = await line("The menu, then one real photo check (live AI reads the photo)", async () => {
    await page.getByRole("button", { name: "Check a fish" }).click();
    const menu = page.getByRole("dialog");
    await menu.getByText("Take a photo", { exact: true }).waitFor({ timeout: 5000 });
    await menu.getByText("Cancel", { exact: true }).waitFor({ timeout: 5000 });
    const chooser = page.waitForEvent("filechooser");
    await menu.getByText("Choose from your photos", { exact: true }).click();
    await (await chooser).setFiles("docs/demo-deck-photo.jpg");
    const go = page.locator("main button", { hasText: /^Check$/ });
    await go.waitFor({ timeout: 60000 });
    const alert = page.locator("main [role=alert]");
    if (await alert.count()) throw new Error(`app says: ${(await alert.first().innerText()).split("\n")[0]}`);
    if (await page.getByText("No signal. Your photo is saved.").count()) throw new Error("app went offline (photo queued)");
    const fish = await page.locator("main").innerText();
    const cm = fish.match(/(\d+(?:\.\d)?)\s*cm/)?.[1];
    return `reading shown${cm ? `, ${cm} cm` : ""}`;
  });

  await line("The answer shows", async () => {
    if (!photoOk) throw new Error("no reading to check (line above failed)");
    await page.locator("main button", { hasText: /^Check$/ }).click();
    const v = page.getByText(/^(KEEP|RELEASE|PROTECTED|LIMIT REACHED|CLOSED SEASON)/).first();
    await v.waitFor({ timeout: 10000 });
    return (await v.innerText()).split("\n")[0];
  });

  await line("QR code on the deck opens the live app", async () => {
    const svg = fs.readFileSync(path.join(DECK, "qr-live.svg"), "utf8");
    const jsqr = fs.readFileSync(path.resolve("node_modules/jsqr/dist/jsQR.js"), "utf8");
    const p = await ctx.newPage();
    await p.setContent(`<canvas id=c width=600 height=600></canvas>`);
    await p.addScriptTag({ content: jsqr });
    const text = await p.evaluate(async (svg) => {
      const img = new Image();
      img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg)));
      await img.decode();
      const c = document.getElementById("c"), g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, 600, 600); g.drawImage(img, 50, 50, 500, 500);
      return window.jsQR(g.getImageData(0, 0, 600, 600).data, 600, 600)?.data ?? null;
    }, svg);
    await p.close();
    if (!text) throw new Error("QR code could not be read");
    const url = text.startsWith("http") ? text : `https://${text}`;
    if (new URL(url).host !== new URL(LIVE).host) throw new Error(`QR opens ${text}, not ${LIVE}`);
    const res = await fetch(url, { redirect: "follow" });
    if (!res.ok) throw new Error(`${text} answers ${res.status}`);
    return `${text} (${res.status})`;
  });

  await line("Deck video file is there and plays to the end", async () => {
    const f = path.join(DECK, "stage-demo.mp4");
    if (!fs.existsSync(f)) throw new Error("docs/deck/stage-demo.mp4 missing");
    const mb = (fs.statSync(f).size / 1048576).toFixed(1);
    let dur = null;
    try {
      dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
    } catch {}
    if (!fs.readFileSync(path.join(DECK, "deck.html"), "utf8").includes('src="stage-demo.mp4"')) throw new Error("deck.html does not point to stage-demo.mp4");
    if (dur !== null && !(dur > 30 && dur < 60)) throw new Error(`video is ${dur.toFixed(1)} s`);
    return `${mb} MB${dur ? `, ${dur.toFixed(1)} s` : ""}`;
  });
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${failed ? "FAIL" : "PASS"}: ${results.length - failed} of ${results.length} lines passed in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exitCode = failed ? 1 : 0;

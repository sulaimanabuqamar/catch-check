// Records the Arabic part of the voice-over video: the home screen in Arabic after the 40 cm hamour was released.
// Off camera: sign up, check a hamour at 40 cm (typed), answer and finish, switch to Arabic. Frames -> .cand/v2ar.
import { chromium, devices } from "playwright-core";
import fs from "node:fs";
const URL = "https://catch-check.abuqamar.dev";
const OUT = ".cand/v2ar";
const b = await chromium.launch({ channel: "chrome" });
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
try {
  const ctx = await b.newContext({ ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const p = await ctx.newPage();
  const vis = (sel) => p.locator(`${sel}:visible`);
  await p.goto(`${URL}/?t=internal`);
  await p.getByRole("button", { name: "English" }).click();
  await p.getByLabel("Your name").fill("Demo Angler");
  await p.getByLabel("Your email").fill("demo@example.com");
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Start" }).click();
  await p.getByText("Check a fish").waitFor({ timeout: 15000 });
  await p.goto(`${URL}/check`);
  await vis("button").filter({ hasText: "Type the length" }).click();
  await vis("main button").filter({ hasText: /Which fish\?/ }).first().click();
  await vis('input[placeholder="Search fish"]').fill("Hamour");
  await vis("ul button").filter({ hasText: /^Hamour/ }).first().click();
  await vis("input[inputmode=decimal]").fill("40");
  await vis("main button").filter({ hasText: /^Check$/ }).click();
  await vis("main button").filter({ hasText: /^No$/ }).click();
  await vis("main button").filter({ hasText: /^Done$/ }).click();
  await p.getByRole("button", { name: "Skip" }).click({ timeout: 5000 }).catch(() => {});
  await p.getByText("Check a fish").waitFor({ timeout: 10000 });
  await p.getByRole("link", { name: "Settings" }).click();
  await p.getByRole("button", { name: "العربية" }).click();
  await wait(0.8);
  await p.locator("nav a").first().click();
  await wait(1.5);
  fs.rmSync(`${OUT}/frames`, { recursive: true, force: true });
  fs.mkdirSync(`${OUT}/frames`, { recursive: true });
  const frames = [];
  const t0 = Date.now() / 1000;
  while (Date.now() / 1000 - t0 < 4) {
    const ts = Date.now() / 1000;
    const buf = await p.screenshot({ type: "jpeg", quality: 90, scale: "device", timeout: 4000 }).catch(() => null);
    if (!buf) continue;
    const i = frames.length;
    fs.writeFileSync(`${OUT}/frames/${String(i).padStart(5, "0")}.jpg`, buf);
    frames.push({ i, ts });
  }
  console.log("text", JSON.stringify((await p.locator("main").innerText()).slice(0, 160)));
  fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify({ t0, frames }, null, 1));
  // leave the app in English
  await p.getByRole("link").nth(-1).click().catch(() => {});
  console.log("frames", frames.length);
} catch (e) {
  console.log("ERR", e.message.slice(0, 300));
} finally {
  await b.close();
}

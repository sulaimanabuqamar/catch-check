// Records the demo on the live site as a phone-size screencast (frames + caption times in .cand/demo). Then: node scripts/demo-compose.mjs
import { chromium, devices } from "playwright-core";
import fs from "node:fs";
const URL = "https://catch-check.abuqamar.dev";
const OUT = ".cand/demo";
const b = await chromium.launch({ channel: "chrome" });
const caps = [];
let t0 = 0;
const cap = (text) => {
  caps.push({ t: (Date.now() - t0) / 1000, text });
  console.log(((Date.now() - t0) / 1000).toFixed(1), text);
};
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
try {
  const ctx = await b.newContext({
    ...devices["iPhone 13"],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await ctx.addInitScript(() => {
    addEventListener(
      "pointerdown",
      (e) => {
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
  fs.rmSync(`${OUT}/frames`, { recursive: true, force: true });
  fs.mkdirSync(`${OUT}/frames`, { recursive: true });
  const frames = [];
  const cdp = await ctx.newCDPSession(p);
  cdp.on("Page.screencastFrame", async (f) => {
    const i = frames.length;
    fs.writeFileSync(
      `${OUT}/frames/${String(i).padStart(5, "0")}.jpg`,
      Buffer.from(f.data, "base64"),
    );
    frames.push({ i, ts: f.metadata.timestamp, w: f.metadata.deviceWidth });
    cdp
      .send("Page.screencastFrameAck", { sessionId: f.sessionId })
      .catch(() => {});
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 88,
    maxWidth: 780,
    maxHeight: 1688,
    everyNthFrame: 1,
  });
  t0 = Date.now();
  const vis = (sel) => p.locator(`${sel}:visible`);
  const ring = async (loc) => {
    const bx = await loc.boundingBox();
    await p.evaluate(
      ([x, y]) =>
        dispatchEvent(
          new PointerEvent("pointerdown", { clientX: x, clientY: y }),
        ),
      [bx.x + bx.width / 2, bx.y + bx.height / 2],
    );
  };

  await p.goto(`${URL}/?t=internal`);
  await p.getByRole("button", { name: "English" }).waitFor();
  cap("Catch Check tells an angler in Abu Dhabi if a fish can be kept.");
  await wait(4.5);
  await p.getByRole("button", { name: "English" }).click();
  await p.getByLabel("Your name").waitFor();
  cap("Testers join the beta with a name and email.");
  await wait(1.5);
  await p
    .getByLabel("Your name")
    .pressSequentially("Demo Angler", { delay: 70 });
  await p
    .getByLabel("Your email")
    .pressSequentially("demo@example.com", { delay: 55 });
  await p.getByRole("checkbox").check();
  await wait(1.2);
  await p.getByRole("button", { name: "Start" }).click();
  await p.getByText("Check a fish").waitFor({ timeout: 15000 });
  await wait(1.5);
  cap("Tap the camera and photograph the fish next to a ruler.");
  await wait(2.5);
  await ring(p.locator("nav label, nav button, nav a").nth(2));
  const respP = p.waitForResponse((r) => r.url().includes("/api/estimate"), {
    timeout: 60000,
  });
  await p
    .locator("nav input[type=file]")
    .setInputFiles("public/fish/sooli.jpg");
  cap("The AI finds the fish and reads its length off the ruler.");
  const d1 = await (await respP).json().catch(() => null);
  console.log(
    "AI1",
    JSON.stringify({
      sp: d1?.speciesId,
      len: d1?.lengthCm,
      unsure: d1?.unsure,
    }),
  );
  await p.waitForFunction(
    () => !document.body.innerText.includes("Measuring your fish"),
    null,
    { timeout: 40000 },
  );
  await wait(2.5);
  cap("The angler checks the fish and the length, and can fix either.");
  await wait(4.5);
  await vis("main button")
    .filter({ hasText: /^Check$/ })
    .click();
  await wait(0.8);
  cap("Big enough: KEEP, and how many more are allowed today.");
  await wait(4.5);
  await vis("main button")
    .filter({ hasText: /^Keep it$/ })
    .click();
  await p.getByText("Who are you?").waitFor();
  cap("After the first check, testers say who they are and rate the app.");
  await wait(2.5);
  await p.getByRole("button", { name: "Other" }).click();
  await wait(0.6);
  await vis("main button").filter({ hasText: /^No$/ }).click();
  await wait(0.6);
  await p.mouse.wheel(0, 300);
  await wait(0.8);
  await p.getByRole("button", { name: "5", exact: true }).click();
  await wait(0.8);
  await p
    .getByLabel("What would you add?")
    .pressSequentially("Demo recording.", { delay: 50 });
  await wait(0.8);
  await p.getByRole("button", { name: "Send" }).click();
  await p.getByText("Check a fish").waitFor({ timeout: 10000 });
  await wait(1.5);

  // second check: typed length, too small
  await p.goto(`${URL}/check`);
  cap("No photo? Type the length instead.");
  await wait(2);
  await vis("button").filter({ hasText: "Type the length" }).click();
  await wait(1);
  await vis("main button")
    .filter({ hasText: /Which fish\?/ })
    .first()
    .click();
  await wait(0.8);
  await vis('input[placeholder="Search fish"]').pressSequentially("Hamour", {
    delay: 80,
  });
  await wait(1.5);
  await vis("ul button")
    .filter({ hasText: /^Hamour/ })
    .first()
    .click();
  await wait(1);
  await vis("input[inputmode=decimal]").pressSequentially("32", { delay: 150 });
  await wait(1.2);
  await vis("main button")
    .filter({ hasText: /^Check$/ })
    .click();
  await wait(0.8);
  cap("Too small: RELEASE, with the minimum size from EAD's rules.");
  await wait(4);
  cap("Then the question we are testing: would you have kept it?");
  await wait(3.5);
  await vis("main button").filter({ hasText: /^Yes$/ }).click();
  await wait(1.2);
  await vis("main button")
    .filter({ hasText: /^Done$/ })
    .click();
  await p.getByText("Check a fish").waitFor({ timeout: 10000 });
  await wait(1.5);

  await p.getByRole("link", { name: "Trips" }).click();
  await wait(0.8);
  cap("The trip log counts each kept fish against the daily limit.");
  await wait(4.5);
  await p.getByRole("button", { name: "Copy catch report" }).first().click();
  cap("It drafts the trip's catch report, ready to paste.");
  await wait(4.5);
  const clip = await p
    .evaluate(() => navigator.clipboard.readText())
    .catch(() => "");
  console.log("clipboard:", JSON.stringify(clip));

  await p.getByRole("link", { name: "Settings" }).click();
  await wait(1);
  cap("Every screen also works in Arabic.");
  await wait(1.5);
  await p.getByRole("button", { name: "العربية" }).click();
  await wait(2);
  await p.locator("nav a").first().click();
  await wait(3);
  await p.locator("nav a").nth(2).click();
  await wait(3);
  await p.locator("nav a").nth(3).click();
  await wait(0.8);
  await p.getByRole("button", { name: "English" }).click();
  await wait(1);

  await p.goto(`${URL}/try`);
  cap(
    "No fish? Open /try on a laptop, hold a ruler to the screen and take the photo.",
  );
  await wait(4.5);
  await p.getByRole("button", { name: "Next fish" }).click();
  await wait(2.5);
  await p.getByRole("button", { name: "Next fish" }).click();
  await wait(2.5);
  cap("Try it on your phone.");
  await wait(3.5);
  await cdp.send("Page.stopScreencast");
  const end = (Date.now() - t0) / 1000;
  fs.writeFileSync(
    `${OUT}/captions.json`,
    JSON.stringify({ t0: t0 / 1000, end, caps, frames }, null, 2),
  );
  console.log("frames", frames.length, "end", end);
} catch (e) {
  console.log("ERR", e.message.slice(0, 400));
} finally {
  await b.close();
}

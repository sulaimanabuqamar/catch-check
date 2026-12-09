// Takes phone screenshots of the live app with demo data. Output: docs/screenshots/*.png
// Usage (from repo root): node scripts/screenshots.mjs   (needs playwright-core; uses installed Chrome)
import { chromium, devices } from "playwright-core";
import { mkdir } from "node:fs/promises";

const URL = process.env.URL ?? "https://catch-check.vercel.app";
const OUT = "docs/screenshots";
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ ...devices["iPhone 13"] });
const page = await ctx.newPage();
const shot = async (name) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log("saved", name);
};

async function run(lang) {
  await page.goto(URL);
  await page.evaluate((l) => {
    localStorage.clear();
    localStorage.setItem("cc.lang", JSON.stringify(l));
    localStorage.setItem("cc.consent", "true");
  }, lang);
  // turn demo mode on through the app itself
  await page.goto(`${URL}/settings`);
  await page.getByRole("switch").first().click();
  await shot(`${lang}-settings`);

  await page.goto(URL);
  await shot(`${lang}-home`);
  await page.goto(`${URL}/fish`);
  await shot(`${lang}-fish`);
  await page.goto(`${URL}/trips`);
  await shot(`${lang}-trips`);

  // verdict: type-the-length path, shaari at 24 cm -> RELEASE
  await page.goto(`${URL}/check`);
  await page.locator("button").filter({ hasText: lang === "ar" ? "اكتب الطول" : "Type the length" }).click();
  await page.locator("button").filter({ hasText: lang === "ar" ? "ما نوع السمكة؟" : "Which fish?" }).click();
  await page.locator("ul button").filter({ hasText: lang === "ar" ? "الشعري" : "Shaari" }).first().click();
  await page.locator("input[inputmode=decimal]").fill("24");
  await page.locator("button").filter({ hasText: lang === "ar" ? "افحص" : "Check" }).last().click();
  await shot(`${lang}-verdict-release`);

  // verdict: hamour 52 cm -> KEEP (demo already has 2 hamour today -> LIMIT REACHED)
  await page.goto(`${URL}/check`);
  await page.locator("button").filter({ hasText: lang === "ar" ? "اكتب الطول" : "Type the length" }).click();
  await page.locator("button").filter({ hasText: lang === "ar" ? "ما نوع السمكة؟" : "Which fish?" }).click();
  await page.locator("ul button").filter({ hasText: lang === "ar" ? "الهامور" : "Hamour" }).first().click();
  await page.locator("input[inputmode=decimal]").fill("52");
  await page.locator("button").filter({ hasText: lang === "ar" ? "افحص" : "Check" }).last().click();
  await shot(`${lang}-verdict-limit`);

  await page.goto(`${URL}/check`);
  await shot(`${lang}-camera`);
  // camera path: a photo goes in, the app guesses (or asks for the length if no guess is available)
  await page.goto(URL);
  // REVIEW_PHOTO: a photo of a fish beside a ruler (default: the safi photo). The second shot uses
  // the low-resolution safi photo, whose ruler hides the tens digit, to show the "check the length" warning.
  await page.locator("nav input[type=file]").setInputFiles(process.env.REVIEW_PHOTO ?? "public/fish/safi.jpg");
  await page.waitForTimeout(9000);
  await shot(`${lang}-review`);
  await page.goto(URL);
  await page.locator("nav input[type=file]").setInputFiles("public/fish/safi.jpg");
  await page.waitForTimeout(9000);
  await shot(`${lang}-review-check`);
}

await run("en");
await run("ar");
await browser.close();

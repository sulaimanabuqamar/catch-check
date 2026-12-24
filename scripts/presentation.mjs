// Puts the pitch deck on the site at /presentation: copies docs/deck, with a lighter copy of the slide 4 video, to public/presentation.
// Run it after every change to the deck, before a deploy: node scripts/presentation.mjs
import fs from "node:fs";
const FROM = "docs/deck/", TO = "public/presentation/";
let html = fs.readFileSync(FROM + "deck.html", "utf8");
const swap = (a, b) => { if (html.split(a).length !== 2) throw new Error("not found once: " + a); html = html.replace(a, b); };
swap('src="stage-demo.mp4"', 'src="stage-demo-web.mp4"');
swap("<head>", '<head>\n<meta name="robots" content="noindex">');
// On a phone or computer that has opened the app, its offline helper answers every request of this address and can't serve a
// video in parts, so there the video comes from the site's other address.
swap('const v = document.getElementById("demo-video");', 'const v = document.getElementById("demo-video");\nif (navigator.serviceWorker?.controller) v.src = "https://catch-check.vercel.app/presentation/stage-demo-web.mp4";');
const keep = TO + "stage-demo-web.mp4";
if (!fs.existsSync(keep)) throw new Error("missing " + keep);
for (const f of fs.readdirSync(TO)) if (f !== "stage-demo-web.mp4") fs.rmSync(TO + f, { recursive: true });
// A phone has no arrow keys: a tap goes forward, a swipe to the right goes back.
swap("</body>", `<script>
let x0 = 0;
addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
addEventListener("touchend", (e) => {
  if (e.touches.length) return;
  e.preventDefault();
  const back = e.changedTouches[0].clientX - x0 > 60;
  dispatchEvent(new KeyboardEvent("keydown", { key: back ? "ArrowLeft" : "ArrowRight" }));
}, { passive: false });
</script>
</body>`);
const files = new Set([...html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/(?:src|poster)="([^"#:]+)"/g)].map((m) => m[1]));
files.delete("stage-demo-web.mp4");
for (const f of files) fs.copyFileSync(FROM + f, TO + f);
fs.cpSync(FROM + "fonts", TO + "fonts", { recursive: true });
fs.writeFileSync(TO + "deck.html", html);
console.log(files.size + 1, "files and the fonts in", TO);

// Lists freely licensed Commons photos for a species and saves small previews to /tmp/cand,
// so a person can pick the clearest one. Usage: node scripts/list-fish-candidates.mjs id "Latin name" ...
import { mkdir, writeFile } from "node:fs/promises";

const UA = "CatchCheck/0.1 (student hackathon project; fish photo credits lookup)";
const FREE = /^(cc0|cc[- ]by|cc[- ]by[- ]sa|public domain|pd)/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(url) {
  for (let i = 0; i < 5; i++) {
    await sleep(800);
    try {
      const r = await fetch(url, { headers: { "user-agent": UA } });
      if (r.ok) return r.json();
    } catch {}
    await sleep(3000 * (i + 1));
  }
  return null;
}

await mkdir("/tmp/cand", { recursive: true });
const args = process.argv.slice(2);
for (let a = 0; a < args.length; a += 2) {
  const [id, latin] = [args[a], args[a + 1]];
  const d = await json(
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch=${encodeURIComponent(`"${latin}" filetype:bitmap`)}&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=240&format=json`,
  );
  const pages = Object.values(d?.query?.pages ?? {});
  let n = 0;
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    const lic = (ii?.extmetadata?.LicenseShortName?.value ?? "").trim();
    if (!ii || !/jpeg|png/.test(ii.mime) || !FREE.test(lic)) continue;
    n++;
    try {
      const img = await fetch(ii.thumburl, { headers: { "user-agent": UA } });
      await writeFile(`/tmp/cand/${id}-${n}.jpg`, Buffer.from(await img.arrayBuffer()));
      console.log(`${id}-${n}\t${lic}\t${p.title.replace(/^File:/, "")}`);
    } catch {}
    await sleep(500);
    if (n >= 10) break;
  }
}

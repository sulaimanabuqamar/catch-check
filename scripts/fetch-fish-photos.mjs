// Finds one freely licensed photo per species on Wikimedia Commons and saves
// a 640px copy to public/fish/<id>.jpg plus credits to src/data/photo-credits.json.
// Usage: node scripts/fetch-fish-photos.mjs   (run from the repo root)
import { writeFile, mkdir } from "node:fs/promises";

const UA = "CatchCheck/0.1 (student hackathon project; fish photo credits lookup)";
const SPECIES = {
  hamour: "Epinephelus coioides",
  "hamour-suman": "Epinephelus areolatus",
  "hamour-mukhatat": "Epinephelus latifasciatus",
  kanaad: "Scomberomorus commerson",
  shaari: "Lethrinus nebulosus",
  zeraidi: "Gnathanodon speciosus",
  safi: "Siganus canaliculatus",
  kofer: "Argyrops spinifer",
  gabit: "Rhabdosargus sarba",
  dhila: "Scomberoides commersonnianus",
  shekhali: "Lethrinus lentjan",
  sooli: "Lethrinus microdon",
  yamah: "Lethrinus borbonicus",
  "jash-um-al-hala": "Carangoides bajad",
  "jash-sal": "Carangoides malabaricus",
  "jash-zarya": "Carangoides fulvoguttatus",
  bisar: "Scomberoides tol",
  sekal: "Rachycentron canadum",
  faskar: "Acanthopagrus bifasciatus",
  jid: "Sphyraena jello",
  badah: "Gerres longirostris",
  yanam: "Plectorhinchus sordidus",
  nisar: "Lutjanus ehrenbergii",
  aqlah: "Lutjanus fulviflamma",
  farsh: "Diagramma pictum",
  kawakawa: "Euthynnus affinis",
  "yellowfin-tuna": "Thunnus albacares",
  dorado: "Coryphaena hippurus",
  "great-barracuda": "Sphyraena barracuda",
  shark: "Carcharhinus limbatus",
  sailfish: "Istiophorus platypterus",
  parrotfish: "Scarus ghobban",
};
// Species whose only licensed images are drawings: show the plain outline instead.
// only drawings or in-water photos on Commons (Rayan: "Out of the water", no drawings) -> outline
const SKIP = new Set(["hamour-mukhatat", "sailfish", "aqlah", "badah", "jash-um-al-hala", "nisar", "yamah"]);
const FREE = /^(cc0|cc[- ]by|cc[- ]by[- ]sa|public domain|pd)/i;
const strip = (s = "") => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(url) {
  for (let i = 0; i < 4; i++) {
    await sleep(700);
    let r;
    try {
      r = await fetch(url, { headers: { "user-agent": UA } });
    } catch {
      console.log("  network error -> retry");
      await sleep(5000);
      continue;
    }
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    console.log(`  http ${r.status} -> retry`);
    await sleep(3000 * (i + 1));
  }
  return null;
}

// Hand-picked files (chosen by looking at candidates) win over the automatic pick.
let OVERRIDES = {};
try { OVERRIDES = JSON.parse(await (await import("node:fs/promises")).readFile("scripts/photo-overrides.json", "utf8")); } catch {}

async function commonsFiles(latin, id) {
  // 0) a hand-picked file  1) the species' Wikipedia lead image  2) Commons search
  const out = [];
  if (OVERRIDES[id]) return [OVERRIDES[id]];
  const sum = await json(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(latin)}`);
  const lead = sum?.originalimage?.source?.split("/").pop();
  if (lead) out.push(decodeURIComponent(lead));
  const s = await json(
    `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srlimit=8&format=json&srsearch=${encodeURIComponent(`"${latin}" filetype:bitmap`)}`,
  );
  for (const h of s?.query?.search ?? []) out.push(h.title.replace(/^File:/, ""));
  return [...new Set(out)];
}

async function info(file) {
  const d = await json(
    `https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=640&format=json&titles=${encodeURIComponent("File:" + file)}`,
  );
  const page = d && Object.values(d.query.pages)[0];
  const ii = page?.imageinfo?.[0];
  if (!ii || !/jpeg|png/.test(ii.mime)) return null;
  const m = ii.extmetadata ?? {};
  const license = strip(m.LicenseShortName?.value);
  if (!FREE.test(license)) return null;
  return {
    file,
    page: ii.descriptionurl,
    thumb: ii.thumburl,
    author: strip(m.Artist?.value) || "Unknown",
    license,
    licenseUrl: m.LicenseUrl?.value ?? null,
  };
}

await mkdir("public/fish", { recursive: true });
const credits = {};
let credits0 = {};
try { credits0 = JSON.parse(await (await import("node:fs/promises")).readFile("src/data/photo-credits.json", "utf8")); } catch {}
Object.assign(credits, credits0);
for (const [id, latin] of Object.entries(SPECIES)) {
  if (SKIP.has(id)) { delete credits[id]; continue; }
  if (credits[id] && !(OVERRIDES[id] && credits[id].file !== OVERRIDES[id])) continue;
  let picked = null;
  for (const f of await commonsFiles(latin, id)) {
    picked = await info(f);
    if (picked) break;
  }
  if (!picked) {
    console.log(`MISSING ${id} (${latin}) — candidates: ${(await commonsFiles(latin, id)).length}`);
    continue;
  }
  try {
    const img = await fetch(picked.thumb, { headers: { "user-agent": UA } });
    if (!img.ok) throw new Error(String(img.status));
    await writeFile(`public/fish/${id}.jpg`, Buffer.from(await img.arrayBuffer()));
  } catch (err) {
    console.log(`MISSING ${id}: image download failed (${err})`);
    continue;
  }
  credits[id] = { latin, ...picked };
  await writeFile("src/data/photo-credits.json", JSON.stringify(credits, null, 2) + "\n");
  console.log(`ok ${id}: ${picked.file} — ${picked.license} — ${picked.author}`);
}
await writeFile("src/data/photo-credits.json", JSON.stringify(credits, null, 2) + "\n");

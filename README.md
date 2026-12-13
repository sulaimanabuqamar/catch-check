# Catch Check · فحص الصيد

**Tatweer Hackathon Edition 2 (Al Dhafra) — Track 1: Environment.** Built by Sulaiman AbuQamar.

**Live:** https://catch-check.abuqamar.dev (also https://catch-check.vercel.app)

An angler photographs a fish next to a ruler (or types its length). Catch Check says whether it may be kept under Abu Dhabi's recreational fishing rules — **KEEP / RELEASE (undersize) / PROTECTED / LIMIT REACHED** — and shows the rule and its source on every verdict. It keeps a trip log against the daily limits and drafts a post-trip catch summary.

- **What we protect:** Abu Dhabi's fish stocks, including Al Dhafra's coast.
- **What threatens them:** keeping undersized, protected or over-limit fish.
- **Evidence it reduces harm:** after every release verdict the app asks, anonymously, *"Would you have kept this fish?"*. Each "yes" is a fish the app returned to the sea.

## Status

| Part | State |
|---|---|
| Separate English and Arabic (right-to-left) versions, chosen on first launch | Working |
| Camera button opens the camera; tapping the ruler, nose and tail is the fallback when no ruler is read | Working |
| Verdict: KEEP / RELEASE / PROTECTED / LIMIT REACHED with one short reason | Working |
| Fish tab: 40 species, out-of-water photos, minimum size and daily limit | Working |
| Trips: fish kept per day against the daily limit, catch report draft to copy | Working — the draft is **not** EAD's official form |
| Demo mode (sample trips; never sent or counted) | Working |
| Rules & Privacy page (all sources, dates, unverified rows, photo credits) | Working |
| Beta sign-up (name, email, consent) before first use | Working |
| Usage, error and feedback recording (one event table in Neon Postgres via Vercel) | Working |
| Password-protected `/admin`: users, per-user timeline, insights (activity, retention, sessions, funnel, feature use, AI cost, technical), errors, feedback, CSV and anonymised CSV | Working |
| AI guess of the fish and its length from the photo, shown as points on the photo (editable) | Working. When the reading looks doubtful the app says *"Check this length against the ruler"*; offline or without a key it asks for the fish and length |
| Protected-waters warnings | Coming — not shown until an official source is found |
| Offline use | Service worker caches the app, rules and viewed fish photos |

## Screenshots

Phone screenshots with demo data (English and Arabic) are in `docs/screenshots/`, taken by `scripts/screenshots.mjs`.

| Home | Fish | Trips | Verdict |
|---|---|---|---|
| ![](docs/screenshots/en-home.png) | ![](docs/screenshots/en-fish.png) | ![](docs/screenshots/en-trips.png) | ![](docs/screenshots/en-verdict-release.png) |
| ![](docs/screenshots/ar-home.png) | ![](docs/screenshots/ar-fish.png) | ![](docs/screenshots/ar-trips.png) | ![](docs/screenshots/ar-verdict-release.png) |

| Length read from the ruler | Doubtful reading flagged |
|---|---|
| ![](docs/screenshots/en-review.png) | ![](docs/screenshots/en-review-check.png) |

The left photo is *Micromesistius poutassou* by HulloThere, [CC BY 4.0](https://commons.wikimedia.org/wiki/File:Micromesistius_poutassou_0703.jpg) (used only for this screenshot; not in the app). The right photo's ruler hides the tens digit of each number, so the reading is flagged for the angler to check.

## How the length is measured

1. The phone shrinks the photo to the size the model reads, so its coordinates match the photo exactly.
2. Claude lists every number printed on the ruler, then points at two numbered marks (far apart), a third mark between them, the fish's snout and the tip of its tail.
3. The server does the maths: fish length in pixels ÷ pixels per centimetre between the two marks.
4. Checks: the third mark must sit where its number says; the two marks must be among the numbers listed; a jump like *…8, 9, 20* (a hidden tens digit) is a misread; the model's own estimate must agree within 20%. If a check fails, the photo is read a second time and the better reading is kept. If it still fails, the app shows the length in amber with *"Check this length against the ruler"*. The angler can always change the number or move the points.

Accuracy test (2026-12-09, `scripts/test-estimate.mjs`, free-licence photos from Wikimedia Commons, live app):

| Photo | True length | App | Flagged |
|---|---|---|---|
| Blue whiting on a measuring board | 27 cm | 27–27.5 cm (5 runs) | No |
| *Nessorhamphus* eel on a measuring board | 49 cm | 49 cm | Yes (false alarm) |
| *Lobianchia* lanternfish on a measuring board | 8 cm | 9 cm | No |
| Fish with a 10 cm scale bar (FDA RFE 0301) | about 69 cm, measured off the scale bar | 69.5 cm | No |
| Spangled emperor (shaari) with a Kodak scale | about 43 cm, measured off the scale | 43.5 cm | No |
| Rabbitfish (safi), low-resolution, tens digits hidden | 9.5 cm | 8.5 cm | Yes |
| Sea lamprey on a custom board | about 51 cm | 7 cm | Yes |

Not yet tested on photos taken by anglers on their own phones.

## Rules sources (all opened 2026-12-09)

1. EAD, *2023 Recreational Fishing* factsheet (Decision No. 4 of 2023) — daily limits for 24 species, prohibited species, protected-area ban. https://www.ead.gov.ae/-/media/Project/EAD/EAD/Documents/KnowledgeHub/Resources-and-Materials/EN-Recreational-Fishing-Factsheet-2023.pdf
2. MOCCAE, *Minimum lengths of fish allowed to catch and market, according to Ministerial Decree No. 580 for the year 2015* (poster). https://moccae.gov.ae/assets/c31a563b/fish_lengths_poster.pdf.aspx
3. Abu Dhabi Media Office, 27 Apr 2026 — Ministerial Decisions No. 74 and 75 of 2026 (breeding-season rule cancelled; Badah allowed for the rest of 2026 only). https://www.mediaoffice.abudhabi/en/environment/under-directives-of-hamdan-bin-zayed-environment-agency-abu-dhabi-implements-ministerial-decisions-reshaping-emirates-fishing-regulations-for-2026/
4. Abu Dhabi Media Office, 13 Jun 2023 — EAD Decision No. 4 of 2023 (catch report after each trip). https://www.mediaoffice.abudhabi/en/environment/environment-agency-abu-dhabi-issues-decision-to-regulate-recreational-fishing-and-fishing-competitions-in-the-emirate/
5. u.ae, *Regulating fishing practices* — lists Ministerial Decree No. 135 of 2017 (Badah ban in Abu Dhabi). https://u.ae/en/information-and-services/environment-and-energy/animal-welfare/regulating-fishing-practices
6. Al Ittihad, 1 Aug 2025 — Arabic names of the 24 limited species. (URL in `src/data/sources.ts`)

Where the sources leave a gap, the app says so instead of guessing. Rows whose Arabic–English name match is our own reading are marked **"Unverified — check EAD"**.

## Fish photos

Every photo is from Wikimedia Commons under a free licence (CC0, CC BY, CC BY-SA or public domain). Author, licence and source page for each photo are in `src/data/photo-credits.json` and on the app's Rules & Privacy page. `scripts/fetch-fish-photos.mjs` shows how they were found. All photos show the fish out of the water; drawings are not used. Species with no suitable licensed out-of-water photo (15 of 40) show a plain outline instead.

## Privacy

Beta users sign up with a name and email and agree to their use being recorded. Name and email are stored only in the server database and shown only on the password-protected `/admin`; the anonymised CSVs leave them out. The app records screens, actions, fish checks, AI results and timings, errors (with the 10 actions before each) and feedback, plus device type, OS, browser, network type, app version, and country and region from the network. No IP address, exact location or phone number is stored. Each photo is sent once to Anthropic's Claude API to guess the fish and its length, and is not stored by the app. The trip log stays on the phone. Demo-mode activity is marked and never counted. Users can delete everything from Settings. Team devices are marked by opening the app once with `?t=internal` and are hidden in `/admin` by default.

## AI tools used

- **Claude** (Anthropic) — research of the rules sources and planning.
- **Claude Code** (Anthropic) — writing the code in this repository.
- **Claude Sonnet 5.5** (Claude API) — inside the app, guesses the fish and reads the ruler in the angler's photo (`src/app/api/estimate/route.ts`).

## Run locally

```bash
npm install
npm run dev
```

Optional environment variables (in `.env.local`, never committed):

- `ANTHROPIC_API_KEY` — turns on the AI fish and length reading. Without it the app asks for the fish and the length.
- `DATABASE_URL` — a Postgres (Neon) connection string for the anonymous counter and `/admin`. Without it the counter is off.

*Catch Check is guidance, not legal advice. EAD's current rules always win.*

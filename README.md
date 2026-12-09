# Catch Check · فحص الصيد

**Tatweer Hackathon Edition 2 (Al Dhafra) — Track 1: Environment.** Built by Sulaiman AbuQamar.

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
| Anonymous proof counter (Neon Postgres via Vercel) and read-only counts page at `/admin` | Working |
| AI guess of the fish and its length from the photo (editable) | Working once `ANTHROPIC_API_KEY` is set in Vercel; without it the app asks for the fish and length |
| Protected-waters warnings | Coming — not shown until an official source is found |
| Offline use | Service worker caches the app, rules and viewed fish photos |

## Screenshots

Phone screenshots with demo data (English and Arabic) are in `docs/screenshots/`, taken by `scripts/screenshots.mjs`.

| Home | Fish | Trips | Verdict |
|---|---|---|---|
| ![](docs/screenshots/en-home.png) | ![](docs/screenshots/en-fish.png) | ![](docs/screenshots/en-trips.png) | ![](docs/screenshots/en-verdict-release.png) |
| ![](docs/screenshots/ar-home.png) | ![](docs/screenshots/ar-fish.png) | ![](docs/screenshots/ar-trips.png) | ![](docs/screenshots/ar-verdict-release.png) |

## Rules sources (all opened 2026-12-09)

1. EAD, *2023 Recreational Fishing* factsheet (Decision No. 4 of 2023) — daily limits for 24 species, prohibited species, protected-area ban. https://www.ead.gov.ae/-/media/Project/EAD/EAD/Documents/KnowledgeHub/Resources-and-Materials/EN-Recreational-Fishing-Factsheet-2023.pdf
2. MOCCAE, *Minimum lengths of fish allowed to catch and market, according to Ministerial Decree No. 580 for the year 2015* (poster). https://moccae.gov.ae/assets/c31a563b/fish_lengths_poster.pdf.aspx
3. Abu Dhabi Media Office, 27 Apr 2026 — Ministerial Decisions No. 74 and 75 of 2026 (breeding-season rule cancelled; Badah allowed for the rest of 2026 only). https://www.mediaoffice.abudhabi/en/environment/under-directives-of-hamdan-bin-zayed-environment-agency-abu-dhabi-implements-ministerial-decisions-reshaping-emirates-fishing-regulations-for-2026/
4. Abu Dhabi Media Office, 13 Jun 2023 — EAD Decision No. 4 of 2023 (catch report after each trip). https://www.mediaoffice.abudhabi/en/environment/environment-agency-abu-dhabi-issues-decision-to-regulate-recreational-fishing-and-fishing-competitions-in-the-emirate/
5. u.ae, *Regulating fishing practices* — lists Ministerial Decree No. 135 of 2017 (Badah ban in Abu Dhabi). https://u.ae/en/information-and-services/environment-and-energy/animal-welfare/regulating-fishing-practices
6. Al Ittihad, 1 Aug 2025 — Arabic names of the 24 limited species. (URL in `src/data/sources.ts`)

Where the sources leave a gap, the app says so instead of guessing. Rows whose Arabic–English name match is our own reading are marked **"Unverified — check EAD"**.

## Fish photos

Every photo is from Wikimedia Commons under a free licence (CC0, CC BY, CC BY-SA or public domain). Author, licence and source page for each photo are in `src/data/photo-credits.json` and on the app's Rules & Privacy page. `scripts/fetch-fish-photos.mjs` shows how they were found. All photos show the fish out of the water; drawings are not used. Species with no suitable licensed photo show a plain outline instead.

## Privacy

No names, phone numbers, locations or photos are stored. Each photo is sent once to Anthropic's Claude API to guess the fish and its length, and is not stored by the app. The trip log stays on the phone. With consent, the counter receives only: species, verdict, yes/no, and the day. Demo mode data is never sent or counted.

## AI tools used

- **Claude** (Anthropic) — research of the rules sources and planning.
- **Claude Code** (Anthropic) — writing the code in this repository.
- **Claude Sonnet 5.5** (Claude API) — inside the app, guesses the fish and reads the ruler in the angler's photo (`src/app/api/estimate/route.ts`).

## Run locally

```bash
npm install
npm run dev
```

*Catch Check is guidance, not legal advice. EAD's current rules always win.*

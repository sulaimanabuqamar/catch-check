# Catch Check · فحص الصيد

**Tatweer Hackathon Edition 2 (Al Dhafra) — Track 1: Environment.** Team Celestial: Sulaiman AbuQamar and Luna El Mabsout.

**Live:** https://catch-check.abuqamar.dev (also https://catch-check.vercel.app)

## Team Celestial

<table>
<tr>
<td align="center" width="200"><img src="docs/team/sulaiman.png" width="150" alt="Sulaiman AbuQamar"><br><b>Sulaiman AbuQamar</b><br>Team lead, built the app</td>
<td align="center" width="200"><img src="docs/team/luna.png" width="150" alt="Luna El Mabsout"><br><b>Luna El Mabsout</b><br>User testing and outreach</td>
</tr>
</table>

## Submission

| | |
|---|---|
| Live app | https://catch-check.abuqamar.dev (open on a phone) |
| Demo video (1 min 36 s, no sound) | [docs/demo.mp4](docs/demo.mp4): sign-up, photo with a ruler, the AI's fish and length, KEEP and RELEASE, the question "Would you have kept it?", trip log against the daily limit, catch report, Arabic, `/try` |
| Final demo video (50 s, with voice-over) | [docs/demo-final.mp4](docs/demo-final.mp4): an angler in Al Dhafra catches a hamour (AI-generated scenes); the fines for undersized fish and over-limit catches; he photographs it with no ruler, and the live app names it, estimates 40 cm and says RELEASE (minimum 45 cm), so he lets it go. Sources and licences: [docs/credits.md](docs/credits.md) |
| Who tested it and what they said | [docs/testing.md](docs/testing.md) and [docs/testing-anonymous.csv](docs/testing-anonymous.csv), made from the beta database by `npm run proof` (no names or emails; team devices left out) |
| Tests on testers' own phones (15–21 Dec) | 10 people signed up (9 on iPhone, 1 on a Mac); 3 took a photo and got an AI reading, and 2 finished a full check and rated it 5 out of 5 ([docs/testing.md](docs/testing.md), 22 Dec). Notes from the first three, on 15 Dec: [docs/testing-notes.md](docs/testing-notes.md) |
| Pitch deck (8 slides, demo-day rubric order) | [docs/deck.pdf](docs/deck.pdf), built from [docs/deck/deck.html](docs/deck/deck.html) with `node scripts/deck.mjs` (tester numbers read from `docs/testing-anonymous.csv`) |
| What already exists and how we differ | [docs/what-exists.md](docs/what-exists.md) |
| AI tools used | [docs/ai-tools.md](docs/ai-tools.md) |
| No fish to test with? | https://catch-check.abuqamar.dev/try on a laptop: hold a ruler against the screen next to the fish and photograph it with the app. Tester guide: [docs/tester-guide.png](docs/tester-guide.png) |
| Run it yourself | [Run locally](#run-locally) below |

An angler photographs a fish, ideally next to a ruler (or types its length). Catch Check says whether it may be kept under Abu Dhabi's recreational fishing rules — **KEEP / RELEASE (undersize) / PROTECTED / LIMIT REACHED** — and shows the rule and its source on every verdict. It keeps a trip log against the daily limits and drafts a post-trip catch summary.

- **What we protect:** Abu Dhabi's fish stocks, including Al Dhafra's coast.
- **What threatens them:** keeping undersized, protected or over-limit fish.
- **Evidence it reduces harm:** after every verdict that is not KEEP, the app asks *"Would you have kept it?"*. Each "yes" is a fish the app sent back to the sea. The answers are counted in `/admin` and in `docs/testing.md`.

## Price and running cost

Plans, counted in photos: a single-fish photo uses 1, a whole-catch photo uses 2. Payments run in Stripe **test mode** (no money moves); the code refuses live keys.

| Plan | Price | Photos a month | Whole-catch photos |
|---|---|---|---|
| Free | AED 0 | 10 | No |
| Angler | AED 4.99 a month | 20 | Yes |
| Fisherman | AED 19.99 a month | 81 | Yes |
| Boat | AED 49.99 a month per boat | 204 per boat, plus the owner's fleet page | Yes |

Each allowance is set so that full use costs at most 40% of the price in AI. One photo unit is priced at the most expensive single-fish photo measured: AED 0.0977, a photo the AI read twice (75 single-fish readings, 14–22 Dec 2026, average AED 0.054). A whole-catch photo uses 2 units; the most expensive measured was AED 0.1080 (55 whole-catch photos), so half of it, AED 0.054, is below the unit price. All from the `ai_request` events, prices in `src/lib/insights.ts`. The rule is in `src/lib/plans.ts`.

| Measured AI cost | |
|---|---|
| One fish | about AED 0.055 (all 48 successful AI readings, 14–22 Dec 2026, from the `ai_request` events: 297,606 input and 11,940 output tokens, Claude Sonnet 5.5 list price of $2 and $10 per million tokens at 3.6725 AED per USD) |
| A whole catch, 3 to 10 fish | AED 0.080 to 0.105 a photo (5 test photos built from fish pictures, 2 runs each, 22 Dec 2026) |
| One fish, test photos | AED 0.045 to 0.098 a photo (7 single-fish test photos, 22 Dec 2026) |

Hosting is not included in these numbers.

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
| Choose a photo from the phone instead of taking one, for single and whole-catch checks (marked as uploads in the data) | Working |
| Catch map: shared checks in 5 km squares, nothing from the last 24 hours; squares where many fish were flagged undersized say "Young fish here: consider moving on". OpenStreetMap tiles through Leaflet | Working, opt-in |
| Beta sign-up (name, email, consent) before first use | Working |
| Feedback after the first check: who the tester is (fishes in the UAE, sometimes, knows an angler, other), from Al Dhafra or not, rating 1–5, what went wrong, what they would add | Working |
| `/try`: licensed fish photos full screen on a laptop, for testing without a fish (no sign-up) | Working |
| `npm run proof`: testing proof (`docs/testing.md`, `docs/testing-anonymous.csv`) from the database | Working |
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

Beta users sign up with a name and email and agree to their use being recorded. Name and email are stored only in the server database and shown only on the password-protected `/admin`; the anonymised CSVs leave them out. The app records screens, actions, fish checks, AI results and timings, errors (with the 10 actions before each) and feedback, plus device type, OS, browser, network type, app version, and country and region from the network. No IP address, exact location or phone number is stored. Each photo is sent once to Anthropic's Claude API to guess the fish and its length, and is not stored by the app. The trip log stays on the phone. Demo-mode activity is marked and never counted. Users can delete everything from Settings. The catch map is off until the angler says yes (asked once after a check, changeable in Settings); then only the 5 km square they are in is sent, never the exact spot, with no name, account or device number, and the map shows nothing from the last 24 hours. Team devices are marked by opening the app once with `?t=internal` and are hidden in `/admin` by default.

## AI tools used

Claude (Anthropic) built the app with Rayan, and Claude Sonnet 5.5 reads the photo inside the app. What each one did is in [docs/ai-tools.md](docs/ai-tools.md).

## Run locally

```bash
npm install
npm run dev
```

Optional environment variables (in `.env.local`, never committed):

- `ANTHROPIC_API_KEY` — turns on the AI fish and length reading. Without it the app asks for the fish and the length.
- `DATABASE_URL` — a Postgres (Neon) connection string for sign-up, usage recording, `/admin` and `npm run proof`. Without it nothing is recorded.
- `ADMIN_PASSWORD` — the password for `/admin` (at least 12 characters).

The demo video is rebuilt with `node scripts/demo-record.mjs` then `node scripts/demo-compose.mjs` (needs Chrome and ffmpeg).

The final demo video is rebuilt with `node scripts/demo-v2-record.mjs docs/demo-deck-photo-boat.jpg` and `node scripts/demo-v2-arabic.mjs` (record the live app), the team's voice-over recording (`.cand/v2/voice-human.mp3`, with each line's start and end in `scripts/demo-v2-voice-human.json`) and `node scripts/demo-v2-compose.mjs` (needs the Pavo AI scenes named in `scripts/demo-v2-scenes.json`, Chrome and ffmpeg; it builds the sound in `scripts/demo-v2-sound.py` and checks every voice line is in place; `scripts/demo-v2-voice.py` makes the earlier Kokoro voice). The deck photos are rebuilt with `python3 scripts/deck-photo.py` (OpenCV).

*Catch Check is guidance, not legal advice. EAD's current rules always win.*

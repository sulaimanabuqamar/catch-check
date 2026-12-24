# Catch Check · فحص الصيد

**Take one photo of a fish and know before you keep it.** Catch Check names the fish, reads its length and tells an angler in Abu Dhabi **KEEP**, **RELEASE** (too small), **PROTECTED** or **LIMIT REACHED**, with the official rule and its source on every answer. English and Arabic, on any phone, no app store.

**Try it:** https://catch-check.abuqamar.dev (open it on a phone). Tatweer Hackathon Edition 2 (Al Dhafra), Track 1: Environment.

| Home | The answer | The fish |
|---|---|---|
| ![Home](docs/screenshots/2026-12-23/home.png) | ![Answer](docs/screenshots/2026-12-23/verdict.png) | ![The fish](docs/screenshots/2026-12-23/fish.png) |

## In one minute

1. **The problem.** Abu Dhabi limits how many of 24 kinds of fish an angler may keep a day, and a national chart sets minimum sizes for 21 kinds: two official documents to check on a boat. An undersized fish can cost up to AED 5,000 (Cabinet Resolution 120/2023). Rules like these work: Abu Dhabi's Sustainable Fisheries Index went from 8% in 2018 to 100% at the end of 2025 (Abu Dhabi Media Office and WAM, August 2026).
2. **What it does.** Photo → the AI names the fish and reads its length → the angler confirms → the verdict, the rule and where it comes from. Typing a length always works, also with no signal. A whole catch can be checked in one photo, and a boat owner sees every boat's catch.
3. **What we measured.** Our iPhone app, with the depth sensor, was 0.2 cm off on average on 5 fresh fish at a store, one measured photo each, worst 0.5 cm (24 Dec 2026), and 0.4 cm off on 44 photos of 4 toy fish, worst 1.2 cm. On the website, 58 of 64 length readings within 1 cm (22 Dec 2026, 5 whole-catch test photos built from published fish pictures, each run twice). 10 people signed up to test it; everyone who finished a check rated it 5 out of 5 ([docs/testing.md](docs/testing.md), 22 Dec). Every daily limit, minimum size and protected fish is checked against the official documents by an automatic test (`npm test`, sources re-read 23 Dec 2026).
4. **Who pays.** Anglers AED 4.99 a month for 36 photos; fishing companies AED 49.99 per boat. Typing a length is free. [Plans and running cost](#price-and-running-cost).

| Look at | |
|---|---|
| Pitch deck | [docs/deck.pdf](docs/deck.pdf) (opens offline from [docs/deck/deck.html](docs/deck/deck.html)) |
| Demo videos | [docs/demo-final.mp4](docs/demo-final.mp4) (with voice-over) · [docs/demo.mp4](docs/demo.mp4) (the whole app, no sound) |
| Who tested it | [docs/testing.md](docs/testing.md), made from the beta database by `npm run proof` (no names or emails) |
| Where every rule comes from | [Rules sources](#rules-sources) below and `src/data/sources.ts` |
| How it differs from existing apps | [docs/what-exists.md](docs/what-exists.md) |
| No fish to test with? | https://catch-check.abuqamar.dev/try on a laptop |

## Team Celestial

<table>
<tr>
<td align="center" width="200"><img src="docs/team/sulaiman.png" width="150" alt="Sulaiman AbuQamar"><br><b>Sulaiman AbuQamar</b><br>Team lead, built the app</td>
<td align="center" width="200"><img src="docs/team/luna.png" width="150" alt="Luna El Mabsout"><br><b>Luna El Mabsout</b><br>User testing and outreach</td>
</tr>
</table>

## More detail

| | |
|---|---|
| Demo video (1 min 36 s, no sound) | [docs/demo.mp4](docs/demo.mp4): sign-up, photo, the AI's fish and length, KEEP and RELEASE, "Would you have kept it?", trip log against the daily limit, catch report, Arabic, `/try` |
| Final demo video (50 s, with voice-over) | [docs/demo-final.mp4](docs/demo-final.mp4): an angler in Al Dhafra catches a hamour (AI-generated scenes) and the live app says RELEASE (minimum 45 cm). Sources and licences: [docs/credits.md](docs/credits.md) |
| Tests on testers' own phones (15–21 Dec) | 10 people signed up (9 on iPhone, 1 on a Mac); 3 took a photo and got an AI reading, and 2 finished a full check and rated it 5 out of 5 ([docs/testing.md](docs/testing.md), 22 Dec). Notes: [docs/testing-notes.md](docs/testing-notes.md) |
| Pitch deck (10 slides and 7 for questions) | [docs/deck.pdf](docs/deck.pdf), built from [docs/deck/deck.html](docs/deck/deck.html) with `node scripts/deck.mjs` |
| AI tools used | [docs/ai-tools.md](docs/ai-tools.md) |
| Run it yourself | [Run locally](#run-locally) below |

- **What we protect:** Abu Dhabi's fish stocks, including Al Dhafra's coast.
- **What threatens them:** keeping undersized, protected or over-limit fish.
- **Evidence it reduces harm:** after every verdict that is not KEEP, the app asks *"Would you have kept it?"*. Each "yes" is a fish the app sent back to the sea. The answers are counted in `/admin` and in `docs/testing.md`.

## Price and running cost

Plans, counted in photos: a single-fish photo uses 1, a whole-catch photo uses 2. Payments run in Stripe **test mode** (no money moves); the code refuses live keys.

| Plan | Price | Photos a month | Whole-catch photos |
|---|---|---|---|
| Free | AED 0 | 10 | No |
| Angler | AED 4.99 a month | 36 | Yes |
| Fisherman | AED 19.99 a month | 147 | Yes |
| Boat | AED 49.99 a month per boat | 368 per boat, plus the owner's fleet page | Yes |

Each allowance is set so that full use costs at most 40% of the price in AI at the average photo. One photo unit is priced at the average single-fish photo, AED 0.054 (75 single-fish readings, 14–22 Dec 2026; the most expensive was AED 0.098). A whole-catch photo uses 2 units; the average one cost AED 0.092, within 2 units. If every photo were the most expensive single-fish photo, full use would cost about 70–72% of the price. All from the `ai_request` events, prices in `src/lib/insights.ts`.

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
| "Check a fish" opens a menu: take a photo or choose one from the phone; tapping the ruler, nose and tail is the fallback when no ruler is read | Working |
| Verdict: KEEP / RELEASE / PROTECTED / LIMIT REACHED with one short reason | Working |
| Fish tab: 40 species, out-of-water photos, minimum size and daily limit | Working |
| Trips: fish kept per day against the daily limit, catch report draft to copy | Working — the draft is **not** EAD's official form |
| Demo mode (sample trips; never sent or counted) | Working |
| Rules & Privacy page (all sources, dates, unverified rows, photo credits) | Working |
| Choose a photo from the phone instead of taking one, for single and whole-catch checks (marked as uploads in the data) | Working |
| Catch map on Home: shared checks as circles about 5 km across, nothing from the last 24 hours, only areas at sea or on the coast; circles are red where many fish were flagged undersized ("Young fish here: consider moving on"). OpenStreetMap tiles, drawn with Leaflet | Working, opt-in |
| Beta sign-up (name, email, consent) before first use | Working |
| Feedback after the first check: who the tester is (fishes in the UAE, sometimes, knows an angler, other), from Al Dhafra or not, rating 1–5, what went wrong, what they would add | Working |
| `/try`: licensed fish photos full screen on a laptop, for testing without a fish (no sign-up) | Working |
| `npm run proof`: testing proof (`docs/testing.md`, `docs/testing-anonymous.csv`) from the database | Working |
| Usage, error and feedback recording (one event table in Neon Postgres via Vercel) | Working |
| Password-protected `/admin`: users, per-user timeline, insights (activity, retention, sessions, funnel, feature use, AI cost, technical), errors, feedback, CSV and anonymised CSV | Working |
| AI guess of the fish and its length from the photo, shown as points on the photo (editable) | Working. When the reading looks doubtful the app says *"Check this length against the ruler"*; offline or without a key it asks for the fish and length |
| Protected-waters warnings | Coming — not shown until an official source is found |
| Offline use | The app, rules and fish pages open with no signal and a typed length is answered at once. A photo taken with no signal is saved on the phone and checked by itself when signal returns (it uses a photo from the plan only once checked) |
| Whole catch in one photo | Working (Angler plan and up) |
| Plans and payment | Working, Stripe test mode (no money moves) |
| Boat owner's page: boats, invite codes, each boat's catch, CSV | Working (Boat plan) |
| Appearance: Automatic, Light or Dark | Working |

## Screenshots

Phone screenshots with demo data (English and Arabic) are in `docs/screenshots/`, taken by `scripts/screenshots.mjs` (before the new look of 23 Dec; the three at the top of this page are current).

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
5. With nothing in the photo to measure against, the length is the model's estimate. When that estimate is from the minimum up to less than 1.1 times it (hamour: 45 to 49 cm), the app gives no keep or release. It says *"Measure it"* and asks for the length (`tooClose()` in `src/lib/verdict.ts`). The same goes for whole-catch photos and photos saved with no signal.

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

## Rules sources

Opened 2026-12-09; the factsheet and the poster were read again on 2026-12-23 and `npm test` checks every value against them (`tests/sources-2026-12-23.json`).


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

Beta users sign up with a name and email and agree to their use being recorded. Name and email are stored only in the server database and shown only on the password-protected `/admin`; the anonymised CSVs leave them out. The app records screens, actions, fish checks, AI results and timings, errors (with the 10 actions before each) and feedback, plus device type, OS, browser, network type, app version, and country and region from the network. No IP address, exact location or phone number is stored. Each photo is sent once to Anthropic's Claude API to guess the fish and its length, and is not stored by the app. The trip log stays on the phone. Demo-mode activity is marked and never counted. Users can delete everything from Settings. The catch map is off until the angler says yes (asked once after a check, changeable in Settings); then only the 5 km area they are in is sent (and only at sea or on the coast), never the exact spot, with no name, account or device number, and the map shows nothing from the last 24 hours. Team devices are marked by opening the app once with `?t=internal` and are hidden in `/admin` by default.

## AI tools used

Claude (Anthropic) built the app with Rayan, and Claude Sonnet 5.5 reads the photo inside the app. What each one did is in [docs/ai-tools.md](docs/ai-tools.md).

## Run locally

```bash
npm install
npm run dev
npm test             # the keep/release rules for every fish, against the official sources
npm run stage-check  # before the pitch: home, sign-up, a real photo check, the answer, the QR code, the deck video
```

Optional environment variables (in `.env.local`, never committed):

- `ANTHROPIC_API_KEY` — turns on the AI fish and length reading. Without it the app asks for the fish and the length.
- `DATABASE_URL` — a Postgres (Neon) connection string for sign-up, usage recording, `/admin` and `npm run proof`. Without it nothing is recorded.
- `ADMIN_PASSWORD` — the password for `/admin` (at least 12 characters).

The demo video is rebuilt with `node scripts/demo-record.mjs` then `node scripts/demo-compose.mjs` (needs Chrome and ffmpeg).

The final demo video is rebuilt with `node scripts/demo-v2-record.mjs docs/demo-deck-photo-boat.jpg` and `node scripts/demo-v2-arabic.mjs` (record the live app), the team's voice-over recording (`.cand/v2/voice-human.mp3`, with each line's start and end in `scripts/demo-v2-voice-human.json`) and `node scripts/demo-v2-compose.mjs` (needs the Pavo AI scenes named in `scripts/demo-v2-scenes.json`, Chrome and ffmpeg; it builds the sound in `scripts/demo-v2-sound.py` and checks every voice line is in place; `scripts/demo-v2-voice.py` makes the earlier Kokoro voice). The deck photos are rebuilt with `python3 scripts/deck-photo.py` (OpenCV).

*Catch Check is guidance, not legal advice. EAD's current rules always win.*

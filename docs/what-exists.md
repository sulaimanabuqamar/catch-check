# What already exists, and how Catch Check is different

Other apps checked 9 December 2026 (app store pages, Google Play, developer and government sites); links below. Catch Check's side brought up to date 14 December 2026.

## Apps that tell anglers what they may keep

| App | What it does | Where it works | Arabic | Reads length from the photo |
|---|---|---|---|---|
| **FishVerify** | Camera identifies the fish, then shows the local size limit, bag limit and season by GPS. Subscription for full features. Started in Florida. | US regions (the store page doesn't list them; reviews mention Florida, California, the Carolinas); no Gulf country mentioned | No (English, Spanish) | No |
| **Fish Rules** | Saltwater and freshwater regulations by GPS, offline, with a catch log. Partnered with Florida's wildlife agency (FWC) and Hawai'i's DAR. | US coasts, US Caribbean, the Bahamas | No | No (no photo ID) |
| **iDfish** | On-device AI identification that works offline, with size and possession limits and protection status. Yearly subscription. | Not named on the store page; Australian developer and store listing | No (English only) | No |
| **FishRight** | "MAY KEEP / UNDERSIZE / CLOSED SEASON / LIMIT REACHED / PROHIBITED" answer per fish; the angler types the length and sees it on a drawn measuring board. Photo ID with a ruler beside the fish. | Türkiye, UK, Spain, France; US freshwater | No (Turkish, English) | No: the angler types it |
| **Fishbrain** | Social fishing app with catch logs and spots; photo ID across 300+ popular sport fish. Has a UAE catches page. | Global | No | No |
| **Generic "Fish Identifier AI" apps** (Fishify, Fisherina, Pic Fish and others) | Photo ID plus general facts; some add US or EU rules, one gives "AI-generated" rules from GPS with a note to verify. | Mostly US / EU | Some | No |
| **Oman Fish ID** | Field guide of 476 species from the Arabian Gulf, Gulf of Oman and Arabian Sea; quizzes and a logbook. | Gulf region | No | No |

## What the UAE has today

- **TAMM** issues the Abu Dhabi recreational fishing licence (weekly or annual). It does not tell an angler whether a fish in their hand may be kept.
- **The rules themselves** are spread across an EAD factsheet (PDF, daily limits for 24 species and the prohibited list), a MOCCAE poster (PDF, minimum lengths, Decree 580/2015) and news releases for changes such as Decisions 74 and 75 of 2026. Visit Abu Dhabi's fishing guide tells anglers to check the "updated species charts" before going out.
- **EAD Decision 4/2023** requires a catch report after each trip, but no public format for it was found.
- **Ras Al Khaimah Fishermen's Association** started using an offline measuring app, «قياس الواقع المعزز» (augmented-reality measure), in 2019: the fisherman films the fish and drags a line across it with a finger, to return fish under the Decree 580 minimum lengths. The article describes it as a tool for the association's fishermen and describes length measuring only (Emarat Al Youm, 8 July 2019; found 14 December 2026).
- We found **no app** that applies Abu Dhabi's daily limits and minimum lengths to a fish and answers keep or release, in English or Arabic.

## How Catch Check differs

1. **Abu Dhabi rules, with sources.** Every limit and length comes from the EAD factsheet or the MOCCAE poster, with its date. Where a rule could not be sourced the app says so instead of guessing.
2. **Arabic first-class.** Separate Arabic (right-to-left) and English versions, with the local fish names anglers use (Hamour, Shaari, Safi, Kanaad).
3. **It measures the fish.** None of the apps above reads the length from the photo; the RAK app has the fisherman drag a line by hand. Catch Check finds the ruler's marks, the snout and the tail itself, works out the length, and warns the angler when the reading looks doubtful.
4. **Daily limits, not only sizes.** The trip log counts fish kept today against EAD's per-person limits and stops at LIMIT REACHED.
5. **Proof that fish go back.** After every verdict that is not KEEP it asks "Would you have kept it?" Each "yes" is a fish that went back because of the app. The answers are counted in the password-protected `/admin` and in `docs/testing.md`.
6. **No install, no subscription, no exact location.** It is a web app: open a link. During the beta, testers give a name and email so we can follow up; no phone number, IP address or exact location is stored.

## Where others are ahead

- FishVerify, Fish Rules and iDfish cover many more regions and species and have years of users.
- Fish Rules and iDfish work fully offline; Catch Check needs a signal for the photo reading (the rest works offline).
- Fish Rules has official partnerships with wildlife agencies. Catch Check has none yet.

## Sources

- FishVerify: https://apps.apple.com/app/id1121514756 · https://play.google.com/store/apps/details?id=com.fishverify
- Fish Rules: https://apps.apple.com/app/id597875361 · FWC partnership https://myfwc.com/news/all-news/fish-app-620 · Hawai'i DAR https://dlnr.hawaii.gov/dar/?p=5257
- iDfish: https://apps.apple.com/au/app/id1068033877
- FishRight: https://play.google.com/store/apps/details?id=com.fishright.app
- Fishbrain fish identifier: https://fishbrain.com/features/fish-identifier · UAE page https://fishbrain.com/countries/ae-united-arab-emirates
- Fishify: https://apps.apple.com/us/app/-/id6761615544 · Fisherina: https://apps.apple.com/app/id6777026792
- Oman Fish ID: https://apps.apple.com/us/app/-/id1289968244
- Ras Al Khaimah measuring app: https://www.emaratalyoum.com/local-section/other/2019-07-08-1.1230866
- TAMM licence: https://www.mediaoffice.abudhabi/en/environment/environment-agency-abu-dhabi-issues-decision-to-regulate-recreational-fishing-and-fishing-competitions-in-the-emirate/
- Visit Abu Dhabi fishing guide: https://visitabudhabi.ae/en/plan-your-trip/article-hub/abu-dhabi-fishing-guide

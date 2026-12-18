# First tests with people outside the team (15 Dec 2026)

> **Update, 15 Dec 2026, 20:30 UAE time** (`npm run proof`): 8 people have now signed up, all on iPhone. Tester photos now reach the app: 3 testers got an AI reading, and 2 finished a full check (both KEEP, both rated 5 out of 5). The live numbers are in [testing.md](testing.md) (9 testers by 18 Dec); the notes below describe the first three testers that morning.

The numbers below come from the beta database (`npm run proof` → [testing.md](testing.md), plus each tester's event log), checked on 15 Dec 2026 at 12:49 UAE time. Team devices are left out.

## Who tested

Three people outside the team, each on their own iPhone (iOS 18.7, Safari), all on 15 Dec (UAE time). Who they are comes from the team, not from the app: the app only asks "Who are you?" after a first result, and none of them reached one.

| Tester | Who (told by the team) | What the app recorded |
|---|---|---|
| T1 | Photographer | Signed up, opened the Trips tab, then the fish pages for shekhali and hamour. |
| T2 | Photographer | Signed up, opened the camera 23 s after opening the link ("Check a fish"), then again from the camera button. No photo recorded. |
| T3 | Recreational fisherman | Signed up, opened the hamour and suman fish pages, then the camera 44 s after opening the link. No photo recorded. |

## What we learned

- Two of the three reached the camera within a minute of opening the shared link, sign-up included.
- The tracking recorded both of them opening the camera on iPhone, but no photo and no result. From the data alone we cannot tell whether they closed the camera or the photo was lost. All 22 photos in the database are from the team's own tests, which sent photos a different way. The iPhone camera step is the first thing we are fixing and measuring.
- The fisherman looked up the hamour rules before he checked a fish, so the fish pages matter as much as the camera.
- Anyone without a fish can try the app on the laptop test page, [/try](https://catch-check.abuqamar.dev/try).

## Not yet known

- How accurate the AI's species and length are on testers' own photos: no tester photo has reached the app yet.
- How often the app changed a keep-or-release decision: no tester reached a verdict yet.

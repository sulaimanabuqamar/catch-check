# Credits

What is in the demo videos and where each piece comes from.

## docs/demo-final.mp4

| Part | Source | Licence |
|---|---|---|
| Story scenes (the man catching the hamour, laying it on the side of the boat and taking out his phone, letting it go) | Generated with Pavo AI (model Agnes Video 2.5 Flash), 14–15 Dec 2026. The man, the boat and the place are fictional. | Generated for this video |
| Voice-over | Recorded by the team (15 Dec 2026). Subtitles are timed to the recording, one line at a time. | Our own work |
| Fish photo the app reads (`docs/demo-deck-photo-boat.jpg`) | A composite made by `scripts/deck-photo.py`: the hamour from [Epinephelus coioides (FDA 162).jpg](https://commons.wikimedia.org/wiki/File:Epinephelus_coioides_(FDA_162).jpg) (US Food and Drug Administration), cut out and colour graded to morning light, on [Wood planks](https://polyhaven.com/a/wood_planks) by Amal Kumar via Poly Haven, painted turquoise to match the boat. No ruler. | Fish: public domain. Planks: CC0 |
| Music | "Desert City" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under Creative Commons: By Attribution 4.0 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Music after Catch Check is introduced (from 19.5 s) | "Ancient Rite" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under Creative Commons: By Attribution 4.0. Played from 1:19 of the track to its end | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Riser and low hit at 19.5 s | Made in code by the team (`scripts/demo-v2-sound.py`) | Our own work |
| App screens | The live site https://catch-check.abuqamar.dev, recorded with Playwright on 14 Dec 2026 using test accounts (`?t=internal`, "Demo Angler", demo@example.com) | Our own work |

**The AI reading in the video is real.** The photo was sent to the live app on 14 Dec 2026; the AI named it Hamour and estimated 40 cm, marked as an estimate because there is no ruler. The verdict (RELEASE, hamour minimum 45 cm) comes from the app's rules table, not from the AI. A photo with no ruler has no measured true length, so the video makes no claim about how accurate the 40 cm is.

**Facts in the voice-over.** "A fine of 1,000 to 5,000 dirhams" for keeping a fish under the legal size: UAE Cabinet Resolution No. 120 of 2023 on administrative violations concerning living aquatic resources, table row 3 (AED 1,000 first time, 2,000 second, 5,000 third), [uaelegislation.gov.ae](https://uaelegislation.gov.ae/en/legislations/2345/regulations/1533/download). "One angler in Abu Dhabi was fined 50,000 dirhams for catching too many": Gulf News, [Fisherman nets Dh50,000 fine in Abu Dhabi for overfishing](https://gulfnews.com/uae/crime/uae-abu-dhabi-fisherman-nets-dh50000-fine-for-overfishing-1.500043120) (EAD fine on a recreational fisherman over the daily catch limit). Hamour minimum 45 cm: the app's rules table, from the Ministerial Decree 580/2015 poster.

The Arabic screen was recorded after a typed 40 cm hamour check on a separate test account.

## Test photos on the deck's phone screens

Made by the team from licensed pictures; none is a photo of a catch.

- Slide 9 (a photo waiting for signal): the faskar from [Acanthopagrus bifasciatus Pakistan 1.jpg](https://commons.wikimedia.org/wiki/File:Acanthopagrus_bifasciatus_Pakistan_1.jpg) by Muhammad Moazzam Khan, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0), cut out and laid on [Wood planks](https://polyhaven.com/a/wood_planks) by Amal Kumar via Poly Haven (CC0).
- Slide 13 (how it measures): the hamour from [Epinephelus coioides Thailand.jpg](https://commons.wikimedia.org/wiki/File:Epinephelus_coioides_Thailand.jpg) by Sahat Ratmuangkhwang, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0), cut out and laid on the same planks, with a ruler drawn by the team.

## Earlier files

- `docs/demo-deck-photo.jpg`: the same hamour with a 30 cm ruler ("UW 280813" by Unterwerk2, [CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:UW_280813.jpg)) at a known scale (true length 38.0 cm; the live AI read 38 cm three times on 14 Dec). Used by the earlier cut of the final video, which had Google Flow scenes.
- `docs/demo.mp4`: the live app only, recorded with `scripts/demo-record.mjs`, using the licensed fish photo `public/fish/sooli.jpg`. No sound.

## Fish photos inside the app

Every fish photo in the app is a licensed photo from Wikimedia Commons. Author and licence for each are in `src/data/photo-credits.json` and are shown on the Rules & Privacy page and under each photo on `/try`.

## App fish photos

Each species photo in `public/fish/` is credited in `src/data/photo-credits.json` (shown in the app on each fish page). `public/fish/thumb/` holds the same photos resized to 224 px wide for the small pictures in lists; nothing else is changed.

## Map

- Map pictures: © OpenStreetMap contributors (Open Database License), from tile.openstreetmap.org. Credited on the map.
- Which 5 km areas touch the sea (`src/data/sea-areas.ts`): made from the OpenStreetMap coastline, © OpenStreetMap contributors (Open Database License).
- The map is drawn with Leaflet 1.9 (BSD 2-Clause License), © Volodymyr Agafonkin and CloudMade.

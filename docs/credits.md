# Credits

What is in the demo videos and where each piece comes from.

## docs/demo-final.mp4

| Part | Source | Licence |
|---|---|---|
| Story scenes (the man fishing, the catch, the phone) | Generated with Google Flow: stills with Nano Banana 3, video with Veo 3.1 Lite, 14 Dec 2026. The man, the boat and the place are fictional. Each scene is marked "AI-generated scene" in the video. | Generated for this video |
| Upscaling of the story scenes (720×1280 to 1080×1920) | [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (`realesrgan-ncnn-vulkan`, model `realesrgan-x4plus`), run on Rayan's Mac | BSD 3-Clause |
| Deck photo (`docs/demo-deck-photo.jpg`, the photo the app measures) | A composite made by `scripts/deck-photo.py` from three licensed photos, laid out at 36 pixels per cm so the fish is exactly 38.0 cm long: | CC BY-SA 4.0 (because of the ruler photo) |
| — fish | [Epinephelus coioides (FDA 162).jpg](https://commons.wikimedia.org/wiki/File:Epinephelus_coioides_(FDA_162).jpg), US Food and Drug Administration, cut out from its background | Public domain |
| — ruler | [UW 280813.jpg](https://commons.wikimedia.org/wiki/File:UW_280813.jpg) by Unterwerk2, cut out from its background | CC BY-SA 4.0 |
| — deck boards | [Wood planks](https://polyhaven.com/a/wood_planks) by Amal Kumar via Poly Haven ([Commons copy](https://commons.wikimedia.org/wiki/File:Wood_planks_diff_8k_(Amal_Kumar_via_Poly_Haven).png)), colour graded to weathered wood | CC0 |
| Music | "Desert City" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under Creative Commons: By Attribution 4.0 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Sound in the story scenes | Generated with the scenes by Veo 3.1 Lite | Generated for this video |
| Tap sounds | Made for this video with ffmpeg (two short decaying tones) | — |
| App screens | The live site https://catch-check.abuqamar.dev, recorded with Playwright on 14 Dec 2026 using a test account (`?t=internal`, "Demo Angler", demo@example.com) | Our own work |

**The AI reading in the video is real.** The deck photo was sent to the live app three times on 14 Dec 2026 and the AI read 38 cm each time, not flagged (true length 38.0 cm). The verdict (RELEASE, hamour minimum 45 cm) comes from the app's rules table, not from the AI.

The end card is drawn by `scripts/demo-final-art.mjs` from `docs/testing.md`. Until testers have used the app it says "Results pending"; it never shows a number that is not in that file.

## docs/demo.mp4

The live app only, recorded with `scripts/demo-record.mjs`, using the licensed fish photo `public/fish/sooli.jpg`. No sound.

## Fish photos inside the app

Every fish photo in the app is a licensed photo from Wikimedia Commons. Author and licence for each are in `src/data/photo-credits.json` and are shown on the Rules & Privacy page and under each photo on `/try`.

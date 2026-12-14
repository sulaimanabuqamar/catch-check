# AI tools used

Catch Check uses AI in two places: to build the app, and inside the app to read the photo. Nothing else in the product is AI. The story scenes in the final demo video are also AI-generated (see the last section).

## Inside the product

| Tool | Where | What it does |
|---|---|---|
| Claude Sonnet 5.5 (Anthropic API, model `claude-sonnet-5-5`, vision) | `src/app/api/estimate/route.ts`, called from the camera step | Looks at the angler's photo once and returns: which fish it is (from the app's own list of species, with a confidence and up to two other candidates), whether a ruler or scale is visible, the printed numbers on it, and pixel positions of two ruler marks, the snout and the tail. The server turns those points into a length in cm (fish pixels ÷ pixels per cm) and also asks the model for its own estimate. If the two disagree by more than 20%, or the length is missing or under 8 cm, the app shows "Check this length against the ruler". With no ruler or scale in the photo, the model estimates the length from the fish and anything of known size around it, and the app says "The AI estimated this length from the photo. Change it if you measured the fish." |

What the AI does **not** do:
- It does not decide the verdict. KEEP / RELEASE / PROTECTED / LIMIT REACHED come from the rules table in `src/data/species.ts`, which is written from EAD's published rules (sources on the Rules & Privacy page).
- It does not see the trip log, the user's name or email.
- The angler always sees the AI's fish and length before the check, and can change either one.

Each photo is resized on the phone, sent once, and not stored. Every AI request is logged (time taken, tokens, success or failure) so the cost and accuracy can be checked in `/admin`. The list price used for the cost is $2 per million input tokens and $10 per million output tokens.

## Used to build it

| Tool | What it did |
|---|---|
| Claude (claude.ai, Claude Opus 5.5) as the build agent | Wrote the code (Next.js app, API routes, database schema, admin panel), the Arabic and English text, the README and docs, and the test and proof scripts. Ran the builds, commits and Vercel deploys from Rayan's Mac through the Claude desktop app. Tested the live site with Playwright (scripted phone-size browser runs), took the screenshots and recorded `docs/demo.mp4`. Every commit carries a `Co-Authored-By: Claude` line. |
| Claude (claude.ai) as the advisor | Read the competition brief and the organisers' emails, set the order of work, wrote the briefs for the build agent and checked each report. |
| Claude Sonnet 5.5 (the same model the app uses) | Used during development to test the length reading against licensed Wikimedia Commons photos of fish beside rulers (`scripts/test-estimate.mjs`). |

Rayan (Sulaiman AbuQamar) chose the problem, made every product decision (what the app does, how it looks, what is stored), set the rules for privacy and design, and decides what is submitted.

No AI image generator was used for anything inside the app. Fish photos in the app are licensed photos from Wikimedia Commons, credited on the Rules & Privacy page and on `/try`.

## Used for the final demo video (`docs/demo-final.mp4`)

| Tool | What it did |
|---|---|
| Pavo AI (app.pavo-ai.work, free plan, model Agnes Video 2.5 Flash, 9:16, 8 s, 720p) | Generated the three story scenes: a fictional angler on a fictional boat catching a hamour, laying it on the side of the boat and taking out his phone, and letting it go. The first scene was made from text; for the other two a still of the same man from the first scene was attached as a reference so he looks the same. |
| Kokoro (kokoro-onnx, open source, Apache-2.0, voice `af_heart`) | Spoke the English voice-over, one subtitle phrase at a time, on Rayan's Mac. |
| Real-ESRGAN (`realesrgan-ncnn-vulkan`, model `realesrgan-x4plus`, open source, BSD 3-Clause) | Used while making the video to compare frames; the scenes in the final cut are resized with ffmpeg. |
| Claude (the build agent) | Wrote the scene prompts and the voice-over script, checked every scene frame by frame for logic and for the same man and clothes, built the fish photo, recorded the live app and edited the video with ffmpeg. |

Not AI: the fish photo the app reads is a composite of a real hamour photo on wood planks, painted to match the boat, and the app screens and the AI's reading (Hamour, 40 cm, an estimate because there is no ruler) are a real recording of the live site. Sources and licences are in [credits.md](credits.md).

An earlier cut of the final video (14 Dec) used Google Flow (Nano Banana 3, Veo 3.1 Lite) for its story scenes; it was replaced by this one.

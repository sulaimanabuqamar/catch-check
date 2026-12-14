# Voice-over for docs/demo-final.mp4 with Kokoro (kokoro-onnx, Apache-2.0), voice af_heart.
# Each subtitle phrase is spoken as its own clip, so every subtitle starts and ends exactly with its words.
# Run with ~/tools/kokoro/venv/bin/python scripts/demo-v2-voice.py  -> .cand/v2/voice/*.wav + voice.json
import json, os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

K = os.path.expanduser("~/tools/kokoro")
OUT = ".cand/v2/voice"
os.makedirs(OUT, exist_ok=True)
kokoro = Kokoro(f"{K}/kokoro-v1.0.onnx", f"{K}/voices-v1.0.bin")

# scene -> phrases. A phrase is one subtitle line. Gap after a phrase in seconds (sentence ends get more).
SCRIPT = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "scripts/demo-v2-script.json"))
out = []
for si, scene in enumerate(SCRIPT):
    for pi, ph in enumerate(scene["phrases"]):
        samples, sr = kokoro.create(ph["say"], voice="af_heart", speed=ph.get("speed", 1.0), lang="en-us", trim=False)
        samples = np.asarray(samples, dtype=np.float32)
        # cut silence only where it is truly silent, keep 60 ms either side so no word is clipped
        a = np.abs(samples)
        on = np.where(a > 0.004)[0]
        lead = max(0, on[0] - int(0.06 * sr)) if len(on) else 0
        tail = min(len(samples), on[-1] + int(0.22 * sr)) if len(on) else len(samples)
        samples = samples[lead:tail]
        f = f"{OUT}/s{si:02d}p{pi:02d}.wav"
        sf.write(f, samples, sr)
        out.append({"scene": si, "phrase": pi, "file": f, "text": ph.get("text", ph["say"]), "dur": len(samples) / sr, "gap": ph.get("gap", 0.25)})
        print(f"{si}.{pi} {len(samples)/sr:5.2f}s  {ph['say']}")
json.dump(out, open(".cand/v2/voice.json", "w"), indent=1)
print("total speech", round(sum(x["dur"] + x["gap"] for x in out), 1), "s")

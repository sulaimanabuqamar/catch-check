# Builds the sound for docs/demo-final.mp4: each voice phrase placed at its exact sample position, over a
# quiet music bed, written as one WAV. Then checks a finished video: cross-correlates every voice phrase
# with the video's own audio and reports where each one actually is.
#   build: ~/tools/kokoro/venv/bin/python scripts/demo-v2-sound.py build
#   check: ~/tools/kokoro/venv/bin/python scripts/demo-v2-sound.py check docs/demo-final.mp4
import json, subprocess, sys
import numpy as np
import soundfile as sf

SR = 48000
D = ".cand/v2"


def load(path):
    # decode anything with ffmpeg to mono float32 at 48 kHz
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


tl = json.load(open(f"{D}/timeline.json"))
phrases = [p for s in tl["scenes"] for p in s["voice"]]

if sys.argv[1] == "build":
    total = tl["ALL"]
    n = int(round(total * SR))
    voice = np.zeros(n, np.float32)
    track = tl.get("voiceTrack")
    if track:
        # a recorded voice-over: the whole recording from 0 s, nothing cut, raised so speech sits near -19 dBFS
        x = load(track)[:n]
        voice[: len(x)] = x
        act = np.abs(voice) > 0.02
        rms = float(np.sqrt(np.mean(voice[act] ** 2))) if act.any() else 0.1
        voice *= min(10 ** (-19 / 20) / rms, 0.98 / max(1e-6, float(np.abs(voice).max())))
        phrases = []
    for p in phrases:
        x = load(p["file"])
        i = int(round(p["at"] * SR))
        j = min(n, i + len(x))
        voice[i:j] += x[: j - i]
        if i + len(x) > n:
            print("WARNING phrase runs past the end:", p["text"])
    bed = load(".cand/music/Desert City.mp3")
    start = int(tl.get("musicFrom", 0) * SR)
    bed = bed[start:start + n]
    if len(bed) < n:
        bed = np.pad(bed, (0, n - len(bed)))
    t = np.arange(n) / SR
    fade = np.clip(t / 1.5, 0, 1) * np.clip((total - t) / 2.5, 0, 1)
    # duck the music a little while the voice speaks
    env = np.convolve((np.abs(voice) > 0.01).astype(np.float32), np.ones(int(0.3 * SR), np.float32) / (0.3 * SR), "same")
    if track:
        # music 11 dB under the voice while he speaks, 4 dB under between lines and over the credits (15 Dec: the first mix was too quiet to hear on a phone)
        vr = float(np.sqrt(np.mean(voice[np.abs(voice) > 0.02] ** 2)))
        br = float(np.sqrt(np.mean(bed ** 2))) + 1e-9
        g_speech = vr * 10 ** (-11 / 20) / br
        gain = g_speech * (1 + (10 ** (7 / 20) - 1) * (1 - np.clip(env * 3, 0, 1)))
    else:
        gain = 0.16 * (1 - 0.45 * np.clip(env * 3, 0, 1))
    mix = voice * 1.0 + bed * gain * fade
    peak = np.abs(mix).max()
    if peak > 0.95:
        mix *= 0.95 / peak
    sf.write(f"{D}/sound.wav", np.stack([mix, mix], 1), SR, subtype="PCM_16")
    print("sound.wav", round(total, 2), "s, voice peak", round(float(np.abs(voice).max()), 2), "phrases", len(phrases))

elif sys.argv[1] == "check":
    a = load(sys.argv[2])
    print("video audio", round(len(a) / SR, 2), "s")
    bad = 0
    for p in phrases:
        x = load(p["file"])
        lo = max(0, int((p["at"] - 3) * SR))
        hi = min(len(a), int((p["at"] + 3) * SR) + len(x))
        seg = a[lo:hi]
        if len(seg) < len(x):
            print(f"MISSING {p['text']!r} (expected at {p['at']:.2f}s, past the end)")
            bad += 1
            continue
        # normalised cross-correlation via FFT
        nfft = 1 << int(np.ceil(np.log2(len(seg) + len(x))))
        c = np.fft.irfft(np.fft.rfft(seg, nfft) * np.conj(np.fft.rfft(x, nfft)), nfft)[: len(seg) - len(x) + 1]
        k = int(np.argmax(c))
        e = np.sqrt(np.sum(x * x) * np.sum(seg[k:k + len(x)] ** 2)) + 1e-9
        found = (lo + k) / SR
        score = c[k] / e
        off = found - p["at"]
        flag = "OK " if abs(off) < 0.05 and score > 0.6 else "BAD"
        if flag == "BAD":
            bad += 1
        print(f"{flag} {p['at']:6.2f}s -> {found:6.2f}s ({off:+.3f}) corr {score:.2f}  {p['text']}")
    print("ALL LINES IN PLACE" if not bad else f"{bad} LINES WRONG")

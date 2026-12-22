# Finds every fish in a photo with the free Community Fish Detector (RF-DETR Nano, exported to ONNX and
# quantized to 8 bits; github.com/filippovarini/community-fish-detector). Runs on Vercel as a Python
# function: no AI request, no cost per photo. Returns each fish's box as fractions of the photo.
from http.server import BaseHTTPRequestHandler
import base64, io, json, os, time
import numpy as np
import onnxruntime as ort
from PIL import Image

MODEL = os.path.join(os.path.dirname(__file__), "_model", "fish-detector-int8.onnx")
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
MIN_SCORE = 0.5  # 32 of 32 test fish found at this level, none false (22 Dec 2026)
_sess = None


def session():
    global _sess
    if _sess is None:
        _sess = ort.InferenceSession(MODEL, providers=["CPUExecutionProvider"])
    return _sess


def iou(a, b):
    x0, y0, x1, y1 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    i = max(0.0, x1 - x0) * max(0.0, y1 - y0)
    return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i + 1e-9)


def detect(img):
    s = session()
    size = s.get_inputs()[0].shape[2]
    x = np.asarray(img.convert("RGB").resize((size, size), Image.BILINEAR), np.float32) / 255.0
    x = ((x - MEAN) / STD).transpose(2, 0, 1)[None]
    dets, logits = s.run(None, {"input": x})
    p = 1 / (1 + np.exp(-logits[0]))
    out = []
    for i in np.argsort(-p.max(1)):
        sc = float(p[i].max())
        if sc < MIN_SCORE:
            break
        cx, cy, w, h = [float(v) for v in dets[0, i]]
        b = [max(0.0, cx - w / 2), max(0.0, cy - h / 2), min(1.0, cx + w / 2), min(1.0, cy + h / 2)]
        if b[2] - b[0] < 0.01 or b[3] - b[1] < 0.01 or any(iou(b, o["b"]) > 0.7 for o in out):
            continue
        out.append({"b": b, "score": round(sc, 3)})
    return out


class handler(BaseHTTPRequestHandler):
    def _send(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        origin = self.headers.get("origin")
        host = self.headers.get("host")
        if origin and host and origin.split("//")[-1].split("/")[0] != host:
            return self._send(403, {"ok": False})
        n = int(self.headers.get("content-length") or 0)
        if n <= 0 or n > 3_000_000:
            return self._send(400, {"ok": False})
        try:
            body = json.loads(self.rfile.read(n))
            img = Image.open(io.BytesIO(base64.b64decode(body["image"])))
        except Exception:
            return self._send(400, {"ok": False})
        t0 = time.time()
        cold = _sess is None
        try:
            fish = detect(img)
        except Exception:
            return self._send(500, {"ok": False})
        self._send(200, {"ok": True, "fish": [{"x0": f["b"][0], "y0": f["b"][1], "x1": f["b"][2], "y1": f["b"][3], "score": f["score"]} for f in fish], "ms": round((time.time() - t0) * 1000), "cold": cold})

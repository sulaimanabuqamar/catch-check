# Builds the demo deck photos: a licensed hamour photo (FDA 162, public domain) and a 30 cm ruler (UW 280813, CC BY-SA 4.0)
# cut out and laid on Poly Haven "Wood planks" (CC0) at 36 px per cm, with shadows and a wet patch.
# python3 scripts/deck-photo.py 38 docs/demo-deck-photo.jpg  |  ... docs/demo-deck-photo-noruler.jpg --no-ruler  |  ... docs/demo-deck-photo-boat.jpg --no-ruler --turquoise (boards painted like the boat in the story, fish graded to morning light)
import cv2, numpy as np, sys
rng = np.random.default_rng(3)
W, H = 1600, 1200
S = 36.0              # px per cm in the photo
TRUE_CM = float(sys.argv[1]) if len(sys.argv) > 1 else 38.0
NORULER = '--no-ruler' in sys.argv
ANG = -7.0           # degrees, group rotation

# deck: Poly Haven "Wood planks" diffuse (CC0), graded to sun-bleached weathered grey-brown
deck = cv2.imread('.cand/deck/planks-2400.jpg')
deck = deck[500:500 + H, 300:300 + W].copy()
hsv = cv2.cvtColor(deck, cv2.COLOR_BGR2HSV).astype(np.float32)
hsv[:, :, 1] *= 0.42
hsv[:, :, 2] = np.clip(hsv[:, :, 2] * 1.12 + 10, 0, 255)
deck = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
deck *= np.array([0.97, 1.0, 1.03])                         # BGR: a touch warm
TURQ = '--turquoise' in sys.argv
if TURQ:
    # paint the boards the boat's turquoise, keeping the wood's grain and wear as light and shade
    g = cv2.cvtColor(deck.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
    g = (g - g.mean()) * 1.5 + 0.86
    paint = np.array([200, 214, 118], np.float32)            # BGR turquoise
    deck = np.clip(paint * g[..., None] * 1.05, 0, 255)
    # bare wood showing through where the paint is worn
    wear = (cv2.GaussianBlur(rng.random((H, W)).astype(np.float32), (0, 0), 9) > 0.53).astype(np.float32)
    wear = cv2.GaussianBlur(wear, (0, 0), 1.5)
    wood = np.array([120, 140, 160], np.float32) * (0.7 + 0.5 * g[..., None])
    deck = deck * (1 - 0.6 * wear[..., None]) + wood * 0.6 * wear[..., None]

def place(canvas_size, img_rgba, scale, center, angle):
    h, w = img_rgba.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), angle, scale)
    M[0, 2] += center[0] - w / 2
    M[1, 2] += center[1] - h / 2
    return cv2.warpAffine(img_rgba, M, canvas_size, flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))

fish = cv2.imread('.cand/deck/fish-cut.png', cv2.IMREAD_UNCHANGED)
ruler = cv2.imread('.cand/deck/ruler-cut.png', cv2.IMREAD_UNCHANGED)
fish_scale = TRUE_CM * S / fish.shape[1]
ruler_scale = S / 106.4

a = np.deg2rad(ANG)
dirv = np.array([np.cos(a), -np.sin(a)])      # along the fish (screen coords; positive ANG = ccw)
perp = np.array([np.sin(a), np.cos(a)])       # "below" the fish
c = np.array([W / 2 + 15, H / 2 - 70]) if not NORULER else np.array([W / 2 + 10, H / 2 + 10])
fish_c = c
# ruler 2.5 cm below the fish belly line, its zero end lined up under the fish snout
fish_half_h = fish.shape[0] * fish_scale / 2
ruler_half_h = ruler.shape[0] * ruler_scale / 2
ruler_len = ruler.shape[1] * ruler_scale
snout = fish_c - dirv * (fish.shape[1] * fish_scale / 2)
zero_off = 53 * ruler_scale                     # px from ruler cut edge to its 0 mark
ruler_c = snout + dirv * (ruler_len / 2 - zero_off) + perp * (fish_half_h + 60 + ruler_half_h)

F = place((W, H), fish, fish_scale, fish_c, ANG).astype(np.float32)
R = place((W, H), ruler, ruler_scale, ruler_c, ANG).astype(np.float32)
if NORULER: R[:] = 0

def shadow(layer, off, blur, strength):
    m = layer[:, :, 3] / 255.0
    M = np.float32([[1, 0, off[0]], [0, 1, off[1]]])
    m = cv2.warpAffine(m, M, (W, H))
    m = cv2.GaussianBlur(m, (0, 0), blur)
    return 1 - strength * m

# wet patch under the fish (wood a little darker where it lay and dripped)
wet = cv2.dilate((F[:, :, 3] > 10).astype(np.uint8) * 255, np.ones((31, 31), np.uint8))
wet = cv2.GaussianBlur(wet.astype(np.float32) / 255, (0, 0), 18)
deck *= (1 - 0.18 * wet)[..., None]
# a few drips
for _ in range(14):
    p = fish_c + dirv * rng.uniform(-500, 500) + perp * rng.uniform(-170, 200)
    r = rng.uniform(4, 13)
    d = np.zeros((H, W), np.float32); cv2.circle(d, (int(p[0]), int(p[1])), int(r), 1.0, -1, cv2.LINE_AA)
    d = cv2.GaussianBlur(d, (0, 0), 2.0)
    deck *= (1 - 0.22 * d)[..., None]

# sun from upper left, low golden hour: shadows fall down-right
sh = shadow(F, (26, 34), 16, 0.55) * shadow(F, (6, 8), 4, 0.35) * shadow(R, (16, 22), 10, 0.45) * shadow(R, (3, 4), 2, 0.3)
img = deck * sh[..., None]

def over(base, layer, grade):
    rgb = layer[:, :, :3] * grade
    al = (layer[:, :, 3] / 255.0)[..., None]
    return base * (1 - al) + rgb * al

# fish: lift it a bit, warm it to the evening light
fgrade = np.array([0.80, 1.05, 1.30]) * 1.35 if TURQ else np.array([0.92, 1.02, 1.14]) * 1.18   # golden-brown under morning light
img = over(img, F, fgrade)
img = over(img, R, np.array([0.88, 0.98, 1.08]) * 1.05)

# light falloff: warm from top-left, darker bottom-right
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
g = 1.08 - 0.28 * ((xx / W) * 0.45 + (yy / H) * 0.55)
img *= g[..., None]
img *= np.array([0.95, 1.0, 1.05])
# grain and a slight lens softness like a phone shot
img = cv2.GaussianBlur(img, (0, 0), 0.6)
img += rng.normal(0, 3.2, img.shape).astype(np.float32)
img = np.clip(img, 0, 255).astype(np.uint8)
out = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else 'docs/demo-deck-photo.jpg'
cv2.imwrite(out, img, [cv2.IMWRITE_JPEG_QUALITY, 90])
print('fish px', TRUE_CM * S, 'ruler px/cm', S, 'saved', out)

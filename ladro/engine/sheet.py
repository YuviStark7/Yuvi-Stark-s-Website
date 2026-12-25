"""Cut the painted sheet out of its photo, and separate ink from colour."""
import cv2, numpy as np

def _corners(img):
    """Four corners of the paper on its white backdrop."""
    f = img.astype(np.float32)
    # paper is warm (red above blue); the backdrop and its shadow are neutral or cool
    warm = (f[..., 2] - f[..., 0]) > 7
    dark = f.max(2) < 120
    m = ((warm | dark) * 255).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = cv2.convexHull(max(cs, key=cv2.contourArea)).reshape(-1, 2).astype(np.float32)
    s, d = c.sum(1), c[:, 0] - c[:, 1]
    return np.float32([c[s.argmin()], c[d.argmax()], c[s.argmax()], c[d.argmin()]])

def load_sheet(path, inset=0.006):
    img = cv2.imread(str(path))
    q = _corners(img); tl, tr, br, bl = q
    w = int(round((np.linalg.norm(tr - tl) + np.linalg.norm(br - bl)) / 2))
    h = int(round((np.linalg.norm(bl - tl) + np.linalg.norm(br - tr)) / 2))
    M = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [w, 0], [w, h], [0, h]]))
    out = cv2.warpPerspective(img, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    p = int(inset * max(w, h))                       # drop the worn, rounded edge
    return out[p:h - p, p:w - p]

def paper_colour(sheet):
    """The bare paper: the common bright tone, in BGR."""
    px = sheet.reshape(-1, 3).astype(np.float32)
    l = px.mean(1)
    return np.median(px[l > np.percentile(l, 80)], axis=0)

def _step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def ink_layer(sheet):
    """The drawing alone: dark ink and fine lines on bare paper, colour removed."""
    f = sheet.astype(np.float32); paper = paper_colour(sheet)
    v = f.max(2)                                     # washes stay bright in one channel; ink is dark in all
    hat = cv2.morphologyEx(cv2.GaussianBlur(v, (0, 0), 1), cv2.MORPH_BLACKHAT,
                           cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
    solid = _step(paper.max() - v, 95, 165)
    lines = _step(hat, 16, 62) * 0.85
    k = np.maximum(solid, lines)[..., None]
    grain = (v - cv2.GaussianBlur(v, (0, 0), 6))[..., None] * 0.18
    ink = np.float32([30, 26, 26])
    return np.clip(paper * (1 - k) + ink * k + grain * (1 - k), 0, 255).astype(np.uint8)

def _noise(h, w, rng, octaves=(6, 14, 34, 80, 170)):
    out = np.zeros((h, w), np.float32); a = 1.0
    for o in octaves:
        g = rng.random((max(2, int(o * h / max(h, w))) + 1, max(2, int(o * w / max(h, w))) + 1)).astype(np.float32)
        out += a * (cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC) - 0.5); a *= 0.55
    return out

def arrival(sheet, seeds, seed=7):
    """When colour reaches each point, 0 to 1. It starts at `seeds` (x, y as fractions) and creeps like wet paint."""
    h, w = sheet.shape[:2]; rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.full((h, w), 1e9, np.float32)
    for i, (sx, sy) in enumerate(seeds):
        d = np.minimum(d, np.hypot(xx - sx * w, yy - sy * h) / h + 0.10 * i)
    f = sheet.astype(np.float32); sat = cv2.GaussianBlur(f.max(2) - f.min(2), (0, 0), 12) / 255
    t = d + 0.30 * _noise(h, w, rng) - 0.22 * sat     # paint runs along painted areas first
    lo, hi = np.percentile(t, [0.05, 99.5])
    return np.clip((t - lo) / (hi - lo), 0, 1)

def bleed_frame(ink, colour, T, p, edge=0.035):
    """Blend at progress p (0..1) with the darker rim that watercolour leaves as it dries."""
    q = p * (1 + 2 * edge) - edge
    a = np.clip((q - T) / edge + 0.5, 0, 1); a = a * a * (3 - 2 * a)
    out = ink * (1 - a[..., None]) + colour * a[..., None]
    if 0 < p < 1:
        rim = np.exp(-((q - T - edge * .55) / (edge * .42)) ** 2)[..., None] * 0.16
        out = out - rim * (255 - colour) * 0.9
    return np.clip(out, 0, 255).astype(np.uint8)

def size_agrees(art, tol=0.06):
    """Does the photographed sheet have the proportions the shop lists? If not, no post may state the size."""
    s = load_sheet(art.image)
    return abs((s.shape[1] / s.shape[0]) / (art.w / art.h) - 1) < tol

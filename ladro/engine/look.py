"""The LADRO look: type, spacing, safe areas, museum label."""
import io, json
from functools import lru_cache
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from .catalog import ROOT

INK = (22, 20, 20); WHITE = (252, 252, 251)      # RGB
REEL = (1080, 1920); POST = (1080, 1350)
SAFE_X, SAFE_TOP, SAFE_BOTTOM = 90, 285, 1500    # phones cover the rest with buttons and captions
CACHE = ROOT / "ladro" / ".cache"

@lru_cache(None)
def font(name, weight, px):
    CACHE.mkdir(exist_ok=True)
    out = CACHE / f"{name}-{weight}.ttf"
    if not out.exists():
        f = TTFont(ROOT / "fonts" / f"{name}-latin.woff2"); f.flavor = None
        axes = {a.axisTag: a.defaultValue for a in f["fvar"].axes} if "fvar" in f else None
        if axes:
            axes["wght"] = weight; f = instancer.instantiateVariableFont(f, axes)
        f.save(out)
    return ImageFont.truetype(str(out), px)

def text_width(t, f, track):
    return sum(f.getlength(c) for c in t) + track * max(0, len(t) - 1)

def draw_line(d, x, y, t, f, track=0, fill=INK, anchor="l"):
    if anchor == "m": x -= text_width(t, f, track) / 2
    if anchor == "r": x -= text_width(t, f, track)
    for c in t:
        d.text((x, y), c, font=f, fill=fill, anchor="ls"); x += f.getlength(c) + track

def fit(lines, name, weight, max_w, start, track_em=0.0):
    px = start
    while px > 20 and max(text_width(l, font(name, weight, px), px * track_em) for l in lines) > max_w: px -= 2
    return px

def wrap(t, f, max_w, track=0):
    out, cur = [], ""
    for w in t.split():
        n = (cur + " " + w).strip()
        if cur and text_width(n, f, track) > max_w: out.append(cur); cur = w
        else: cur = n
    return out + [cur] if cur else out

def layer(size): return Image.new("RGBA", size, (0, 0, 0, 0))

def headline(size, lines, y_top, px=None, fill=INK, max_w=None, anchor="l"):
    """Big Montserrat capitals. Returns one transparent layer per line, so lines can arrive in turn."""
    W = size[0]; max_w = max_w or W - 2 * SAFE_X
    lines = [l.upper() for l in lines]
    px = px or fit(lines, "montserrat", 800, max_w, 118, -0.02)
    f = font("montserrat", 800, px); x = SAFE_X if anchor == "l" else W / 2; out = []
    for i, l in enumerate(lines):
        im = layer(size); draw_line(ImageDraw.Draw(im), x, y_top + int(px * (0.78 + 1.04 * i)), l, f, -0.02 * px, fill + (255,), anchor)
        out.append(im)
    return out, int(px * (0.8 + 1.04 * (len(lines) - 1)) + px * 0.2)

def label(size, art, y, fill=INK, with_size=True, x=SAFE_X):
    """The small museum label that signs every piece."""
    im = layer(size); d = ImageDraw.Draw(im); c = fill + (255,); mw = size[0] - 2 * x
    f = font("montserrat", 800, 40)
    for l in wrap(art.title, f, mw): draw_line(d, x, y, l, f, 0, c); y += 48
    g = font("inter", 400, 29); y += 4
    facts = [f"Yuvi Stark, {art.year}" if art.year else "Yuvi Stark", art.medium]
    if with_size: facts.append(art.size)
    for l in facts: draw_line(d, x, y, l, g, 0, fill + (205,)); y += 41
    return im

def over(frame, im, alpha=1.0, glow=None):
    """Lay an RGBA layer on a BGR frame. `glow` is a paper colour that keeps type readable over a painting."""
    a = np.asarray(im, np.float32); m = a[..., 3] / 255 * alpha
    ys, xs = np.where(m > 0)
    if not len(ys): return frame
    pad = 70; y0, y1 = max(0, ys.min() - pad), min(m.shape[0], ys.max() + pad); x0, x1 = max(0, xs.min() - pad), min(m.shape[1], xs.max() + pad)
    out = frame.copy(); r = out[y0:y1, x0:x1].astype(np.float32); mm = m[y0:y1, x0:x1]
    if glow is not None:
        k = cv2.dilate(mm, np.ones((25, 25))); k = np.clip(cv2.GaussianBlur(k, (0, 0), 20) * 1.15, 0, .93)[..., None]
        r = r * (1 - k) + np.float32(glow) * k
    r = r * (1 - mm[..., None]) + a[y0:y1, x0:x1, 2::-1] * mm[..., None]
    out[y0:y1, x0:x1] = np.clip(r, 0, 255).astype(np.uint8)
    return out

def focus(art, sheet):
    p = json.loads((ROOT / "ladro/brand/focus.json").read_text()).get(str(art.id))
    if p: return [tuple(q) for q in p]
    # no hand-picked points: take the most detailed, most coloured spots, well apart
    g = cv2.cvtColor(sheet, cv2.COLOR_BGR2GRAY).astype(np.float32); f = sheet.astype(np.float32); h, w = g.shape
    s = cv2.GaussianBlur(np.abs(cv2.Laplacian(g, cv2.CV_32F, ksize=5)), (0, 0), w / 22); s /= s.max()
    s *= 0.4 + cv2.GaussianBlur(f.max(2) - f.min(2), (0, 0), w / 22) / 160
    s[: h // 12] = s[-h // 12:] = 0; s[:, : w // 10] = s[:, -w // 10:] = 0; pts = []
    for _ in range(5):
        y, x = np.unravel_index(s.argmax(), s.shape); pts.append((x / w, y / h))
        cv2.circle(s, (int(x), int(y)), int(w * .2), 0, -1)
    return pts

"""Carousel, stories and the LinkedIn picture."""
import cv2, numpy as np
from PIL import ImageDraw
from . import look as L
from .reels import Stage
from .sheet import ink_layer, _noise

def _half(s, size, cx, cy, vh, at=.5):
    """Half ink, half colour: the face beneath the face."""
    A = s.view(ink_layer(s.sheet), cx, cy, vh, size).astype(np.float32); B = s.view(s.sheet, cx, cy, vh, size).astype(np.float32); W, H = size
    xx = np.arange(W, dtype=np.float32)[None] + _noise(H, W, np.random.default_rng(s.art.id), (5, 13, 40, 90)) * 90
    a = np.clip((xx - W * at) / 26 + .5, 0, 1)[..., None]; rim = np.exp(-((xx - W * at - 16) / 13) ** 2)[..., None] * .16
    return np.clip(A * (1 - a) + B * a - rim * (255 - B), 0, 255).astype(np.uint8)

def _calm(frame, need, paper, top, bottom):
    g = np.abs(frame.astype(np.float32) - paper).max(2)[:, 80:-80].mean(1); c = np.concatenate([[0], np.cumsum(g)])
    return min(range(top, bottom - need, 10), key=lambda y: c[y + need] - c[y])

def _words(s, frame, lines, px, top, bottom):
    size = (frame.shape[1], frame.shape[0]); px = min(px, L.fit([l.upper() for l in lines], "montserrat", 800, size[0] - 180, px, -.02))
    _, need = L.headline(size, lines, 0, px); ls, _ = L.headline(size, lines, _calm(frame, need, s.paper, top, bottom), px)
    for l in ls: frame = L.over(frame, l, 1, s.paper)
    return frame

def _whole(s, size, note=None):
    W, H = size; vh = s.full(size, .13) * 1.12; f = s.view(s.sheet, .5, .5 + .07 * vh, vh, size); bottom = H / 2 - .07 * H + H / vh / 2
    f = L.over(f, L.label(size, s.art, int(bottom + 84), with_size=s.size_ok))
    if note:
        im = L.layer(size); L.draw_line(ImageDraw.Draw(im), W - L.SAFE_X, H - 70, note, L.font("inter", 600, 29), 0, L.INK + (255,), "r"); f = L.over(f, im)
    return f

def _statement(size, text, sign):
    W, H = size; f = np.full((H, W, 3), L.WHITE[::-1], np.uint8); im = L.layer(size); d = ImageDraw.Draw(im); g = L.font("montserrat", 800, 66)
    lines = L.wrap(text, g, W - 2 * L.SAFE_X, -1.3); y = (H - len(lines) * 78) // 2 + 30
    for l in lines: L.draw_line(d, L.SAFE_X, y, l, g, -1.3, L.INK + (255,)); y += 78
    L.draw_line(d, L.SAFE_X, H - 90, sign, L.font("inter", 500, 30), 0, L.INK + (200,)); return L.over(f, im)

STATEMENT = "I paint what remains when people stop performing: the face beneath the face, the feeling beneath the gesture."

def make(art, copy, out, stage=None):
    s = stage or Stage(art); P, R = L.POST, L.REEL; pts = s.focus; made = {}
    cx, cy = (float(np.mean([p[k] for p in pts[:3]])) for k in (0, 1))
    def save(name, f): cv2.imwrite(str(out / name), f, [cv2.IMWRITE_JPEG_QUALITY, 94]); return name
    vh = .74; c = s.clamp(cx, cy, vh, P); cover = _half(s, P, *c, vh)
    slides = [_words(s, cover, copy["hook"], 104, 70, 1290)]
    for (x, y), line in zip(pts[:2] if len(pts) < 3 else (pts[0], pts[2]), copy["slides"]):
        z = .34; slides.append(_words(s, s.view(s.sheet, *s.clamp(x, y, z, P), z, P), line, 74, 70, 1290))
    slides += [_whole(s, P), _statement(P, STATEMENT, "Yuvi Stark, yuvistark.com")]
    made["carousel"] = [save(f"carousel-{i+1}.jpg", f) for i, f in enumerate(slides)]
    made["linkedin"] = [save("linkedin.jpg", cover)]
    z = .44; stories = [_words(s, _half(s, R, *s.clamp(cx, cy, .8, R), .8), copy["hook"], 118, L.SAFE_TOP, L.SAFE_BOTTOM),
                        _words(s, s.view(s.sheet, *s.clamp(*pts[1], z, R), z, R), copy["slides"][0], 92, L.SAFE_TOP, L.SAFE_BOTTOM), _whole(s, R)]
    made["stories"] = [save(f"story-{i+1}.jpg", f) for i, f in enumerate(stories)]
    return made

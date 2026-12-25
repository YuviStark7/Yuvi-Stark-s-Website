"""Videos made from the painting itself: colour bleeding in, a closer look, ink against colour."""
import subprocess
import cv2, numpy as np
from . import look as L
from .sheet import load_sheet, ink_layer, arrival, bleed_frame, paper_colour, size_agrees

cv2.setNumThreads(2)                             # several videos render side by side
FPS = 30; W, H = L.REEL
ease = lambda t: (lambda x: x * x * x * (x * (6 * x - 15) + 10))(float(np.clip(t, 0, 1)))
ramp = lambda t, a, b: ease((t - a) / (b - a))

class Writer:
    """Frames in, finished mp4 out. A silent track is included because some platforms reject files without one."""
    def __init__(self, path, size=(W, H), audio=None):
        cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{size[0]}x{size[1]}", "-r", str(FPS), "-i", "-"]
        cmd += ["-i", str(audio)] if audio else ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
        cmd += ["-map", "0:v", "-map", "1:a", "-shortest", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
                "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(path)]
        self.p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    def write(self, f): self.p.stdin.write(f.tobytes())
    def __enter__(self): return self
    def __exit__(self, *e):
        self.p.stdin.close()
        if self.p.wait() and not e[0]: raise RuntimeError("ffmpeg failed")

class Stage:
    """The sheet lying on a white table, with a camera above it."""
    def __init__(self, art):
        self.art = art; self.sheet = load_sheet(art.image); h, w = self.sheet.shape[:2]; self.h, self.w = h, w
        self.pad = int(max(h, w * 16 / 9) * 0.6); self.paper = paper_colour(self.sheet)
        bg = np.full((h + 2 * self.pad, w + 2 * self.pad), 1.0, np.float32); p = self.pad
        sh = np.zeros_like(bg); sh[p + 6:p + h + 14, p + 3:p + w + 5] = 1
        sh = cv2.GaussianBlur(sh, (0, 0), 16) * 0.20 + cv2.GaussianBlur(sh, (0, 0), 4) * 0.12
        self.table = (np.float32(L.WHITE[::-1]) * (1 - sh[..., None])).astype(np.uint8)
        self.focus = L.focus(art, self.sheet); self.size_ok = size_agrees(art)
    def view(self, img, cx, cy, vh, size=(W, H), roll=0.0):
        """Look at fraction (cx, cy) of the sheet, seeing `vh` sheet-heights from top to bottom."""
        z = size[1] / (vh * self.h); M = cv2.getRotationMatrix2D((cx * self.w + self.pad, cy * self.h + self.pad), roll, z)
        M[:, 2] += np.float64([size[0] / 2, size[1] / 2]) - np.float64([cx * self.w + self.pad, cy * self.h + self.pad])
        world = self.table.copy(); world[self.pad:self.pad + self.h, self.pad:self.pad + self.w] = img
        if z < 0.95: world = cv2.GaussianBlur(world, (0, 0), 0.5 / z)
        return cv2.warpAffine(world, M, size, flags=cv2.INTER_CUBIC, borderValue=L.WHITE[::-1])
    def clamp(self, cx, cy, vh, size=(W, H)):
        """Keep the window on the paper."""
        hw = vh * self.h * size[0] / size[1] / 2 / self.w; hh = vh / 2
        return (0.5 if hw >= .5 else float(np.clip(cx, hw, 1 - hw))), (0.5 if hh >= .5 else float(np.clip(cy, hh, 1 - hh)))
    def full(self, size=(W, H), margin=0.09):
        """How far back the camera stands to see the whole sheet with space around it."""
        return max(1 + 2 * margin, (self.w * (1 + 2 * margin)) * size[1] / size[0] / self.h)

def quiet_band(frame, need, paper):
    """The calmest strip of the picture, where words cover the least."""
    g = np.abs(frame.astype(np.float32) - paper).max(2); g = g[:, L.SAFE_X:W - L.SAFE_X].mean(1)
    c = np.concatenate([[0], np.cumsum(g)]); ys = range(L.SAFE_TOP, L.SAFE_BOTTOM - need, 12)
    return min(ys, key=lambda y: c[y + need] - c[y])

def _lerp(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))

def bleed(art, hook, out, stage=None, secs=9.0):
    s = stage or Stage(art); ink = ink_layer(s.sheet); inkf = ink.astype(np.float32); col = s.sheet.astype(np.float32)
    T = arrival(s.sheet, s.focus[:2], seed=art.id); n = int(secs * FPS)
    cx = float(np.mean([p[0] for p in s.focus[:3]])); cy = float(np.mean([p[1] for p in s.focus[:3]]))
    a = (*s.clamp(cx, cy, .80), .80); b = (*s.clamp(cx, cy, .70), .70); end = (0.5, 0.5 + .055 * s.full(), s.full())
    first = s.view(ink, *a); _, need = L.headline((W, H), hook, 0); y = quiet_band(first, need, s.paper)
    lines, _ = L.headline((W, H), hook, y)
    shown = s.h / (s.full() * s.h) * H; bottom = H / 2 - .055 * H + shown / 2
    lab = L.label((W, H), art, int(min(bottom + 128, 1580)), with_size=s.size_ok)
    with Writer(out) as w:
        for i in range(n):
            t = i / FPS; p = ramp(t, 1.5, 6.2); z = ramp(t, 5.7, 7.4)
            cam = _lerp(_lerp(a, b, ease(t / 6.2)), end, z)
            f = s.view(bleed_frame(inkf, col, T, p) if 0 < p < 1 else (ink if p == 0 else s.sheet), *cam)
            for k, l in enumerate(lines):
                al = min(1.0, 1.0 if k == 0 else (t - .55 * k) / .12) * (1 - ramp(t, 2.9, 3.6))
                if al > 0: f = L.over(f, l, al, s.paper)
            if t > 7.0: f = L.over(f, lab, ramp(t, 7.0, 7.5))
            w.write(f)
    return out

def closer(art, lines, out, stage=None):
    """Four slow close-ups, one phrase each, then the whole work."""
    s = stage or Stage(art); shots = list(zip(s.focus[1:] + s.focus[:1], lines)); d = 1.9; tail = 3.0
    with Writer(out) as w:
        for k, (pt, line) in enumerate(shots):
            z0, z1 = (.40, .34) if k % 2 == 0 else (.35, .41); dx = .02 * (-1) ** k
            v0 = s.view(s.sheet, *s.clamp(pt[0], pt[1], z0), z0); _, need = L.headline((W, H), line, 0, px=84)
            ls, _ = L.headline((W, H), line, quiet_band(v0, need, s.paper), px=min(84, L.fit([l.upper() for l in line], "montserrat", 800, W - 180, 84, -.02)))
            for i in range(int(d * FPS)):
                t = i / (d * FPS); vh = z0 + (z1 - z0) * t; f = s.view(s.sheet, *s.clamp(pt[0] + dx * (t - .5), pt[1], vh), vh, roll=.6 * (t - .5) * (-1) ** k)
                for l in ls: f = L.over(f, l, 1, s.paper)
                w.write(f)
        F = s.full(); bottom = H / 2 - .055 * H + H / F / 2; lab = L.label((W, H), art, int(min(bottom + 128, 1580)), with_size=s.size_ok)
        for i in range(int(tail * FPS)):
            t = i / FPS; e = ease(t / 1.0); vh = F * (.86 + .14 * e)
            w.write(L.over(s.view(s.sheet, .5, .5 + .055 * vh, vh), lab, ramp(t, .5, .9)))
    return out

def split(art, out, stage=None, secs=7.0):
    """Ink on one side, colour on the other, and an edge that breathes between them. Ends where it began, so it loops."""
    s = stage or Stage(art); ink = ink_layer(s.sheet); n = int(secs * FPS); fx = float(np.mean([p[0] for p in s.focus[:3]])); fy = float(np.mean([p[1] for p in s.focus[:3]]))
    vh = .78; cx, cy = s.clamp(fx, fy, vh); A = s.view(ink, cx, cy, vh); B = s.view(s.sheet, cx, cy, vh)
    rng = np.random.default_rng(art.id); from .sheet import _noise
    wob = _noise(H, W, rng, (5, 13, 40, 90)) * 90; xx = np.arange(W, dtype=np.float32)[None] + wob; f = L.font("montserrat", 800, 46); from PIL import ImageDraw
    def tag(t, x, anchor): im = L.layer((W, H)); L.draw_line(ImageDraw.Draw(im), x, 1455, t, f, 0, L.INK + (255,), anchor); return im
    li, lc = tag("Ink", L.SAFE_X, "l"), tag("Colour", W - L.SAFE_X, "r"); mid = .5
    with Writer(out) as w:
        for i in range(n):
            u = i / n; x = W * (mid + .47 * np.sin(2 * np.pi * u) * (1 if u < .5 else .9)); a = np.clip((xx - x) / 26 + .5, 0, 1)[..., None]
            rim = np.exp(-((xx - x - 16) / 13) ** 2)[..., None] * .16; g = A * (1 - a) + B * a - rim * (255 - B.astype(np.float32))
            g = np.clip(g, 0, 255).astype(np.uint8)
            g = L.over(g, li, float(np.clip((x - 230) / 90, 0, 1)), s.paper); g = L.over(g, lc, float(np.clip((W - 330 - x) / 90, 0, 1)), s.paper); w.write(g)
    return out

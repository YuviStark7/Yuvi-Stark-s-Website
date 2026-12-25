"""Real footage: straighten it, find the good moments, and cut the three kinds of video Yuvi shoots."""
import hashlib, json, subprocess, tempfile
from pathlib import Path
import cv2, numpy as np
from . import look as L, words as Wd
from .reels import FPS, W, H, Writer, Stage, ramp, quiet_band
PAPER = np.float32([226, 232, 245])

def run(*a):
    r = subprocess.run([str(x) for x in a], capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip()[-600:] or "ffmpeg failed")

def probe(path):
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], check=True, capture_output=True, text=True).stdout)
    v = next((s for s in j["streams"] if s["codec_type"] == "video" and not s.get("disposition", {}).get("attached_pic")), None)
    rot = 0 if not v else int(next((d["rotation"] for d in v.get("side_data_list", []) if "rotation" in d), 0))
    w, h = (v["width"], v["height"]) if v else (0, 0)
    if rot % 180: w, h = h, w
    return {"seconds": float(j["format"]["duration"]), "video": bool(v), "audio": any(s["codec_type"] == "audio" for s in j["streams"]),
            "w": w, "h": h, "hdr": bool(v) and v.get("color_transfer") in ("arib-std-b67", "smpte2084")}

def _busy_x(path):
    """Where the action is, left to right, so a sideways clip is cropped around the hand and not the table."""
    c = cv2.VideoCapture(str(path)); n = int(c.get(cv2.CAP_PROP_FRAME_COUNT)); acc = None; prev = None
    for i in np.linspace(0, max(0, n - 2), 24).astype(int):
        c.set(cv2.CAP_PROP_POS_FRAMES, int(i)); ok, f = c.read()
        if not ok: continue
        g = cv2.cvtColor(cv2.resize(f, (160, 90)), cv2.COLOR_BGR2GRAY).astype(np.float32)
        if prev is not None: d = np.abs(g - prev).sum(0); acc = d if acc is None else acc + d
        prev = g
    if acc is None or acc.sum() < 1: return .5
    acc = np.maximum(acc - np.median(acc), 0); return float((acc * np.arange(160)).sum() / max(acc.sum(), 1e-6) / 160) if acc.sum() else .5

def normalise(path, cache):
    """Any phone clip in; upright 1080x1920, 30 fps, ordinary colour out. Always has a sound track."""
    path = Path(path); cache = Path(cache); cache.mkdir(parents=True, exist_ok=True); st = path.stat()
    out = cache / (hashlib.sha1(f"{path.resolve()}{st.st_size}{st.st_mtime_ns}".encode()).hexdigest()[:16] + ".mp4")
    if out.exists(): return out
    p = probe(path)
    if not p["video"]: raise ValueError(f"{path.name} has no picture")
    vf = []
    if p["hdr"]: vf.append("zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv")
    x = f"(iw-{W})*{np.clip(_busy_x(path), 0, 1):.3f}" if p["w"] > p["h"] else f"(iw-{W})/2"
    vf.append(f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}:{x}:(ih-{H})/2,fps={FPS},setsar=1,format=yuv420p")
    tmp = out.with_suffix(".part.mp4"); sil = [] if p["audio"] else ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
    run("ffmpeg", "-y", "-v", "error", "-i", path, *sil, "-vf", ",".join(vf), "-map", "0:v:0", "-map", "0:a:0" if p["audio"] else "1:a", "-shortest",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "15", "-g", "15", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", tmp)
    tmp.rename(out); return out

def moments(clip, want, length):
    """The `want` best stretches of `length` seconds: sharp, well lit, something happening, not all alike."""
    c = cv2.VideoCapture(str(clip)); n = int(c.get(cv2.CAP_PROP_FRAME_COUNT)); step = 6; S = []; prev = None; i = 0
    while c.grab():
        if i % step == 0:
            f = cv2.resize(c.retrieve()[1], (180, 320)); g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32)
            mv = 0 if prev is None else np.abs(g - prev).mean(); prev = g
            S.append((cv2.Laplacian(g, cv2.CV_32F).var(), mv, 1 - abs(g.mean() - 125) / 125))
        i += 1
    if not S: return []
    S = np.float32(S); r = lambda v: v.argsort().argsort() / max(1, len(v) - 1)
    mv = S[:, 1]; shake = np.clip((mv - 22) / 20, 0, 1)
    q = .45 * r(S[:, 0]) + .4 * r(mv) + .15 * S[:, 2] - .6 * shake; q[S[:, 2] < .15] -= 1
    k = max(1, int(length * FPS / step)); total = len(S)
    if total <= k: return [(0.0, n / FPS, float(q.mean()))]
    win = np.convolve(q, np.ones(k) / k, "valid"); out = []; gap = max(k, total // (want * 2))
    while len(out) < want and win.max() > -9:
        j = int(win.argmax()); out.append((j * step / FPS, j * step / FPS + length, float(win[j]))); win[max(0, j - gap):j + gap] = -10
    return sorted(out)

class _Reader:
    def __init__(self): self.c = {}
    def at(self, src, t):
        k = str(src)
        if k not in self.c: self.c[k] = [cv2.VideoCapture(k), -1, None]
        s = self.c[k]; want = int(round(t * FPS))
        if s[1] > want or want - s[1] > 45: s[0].set(cv2.CAP_PROP_POS_FRAMES, want); s[1] = want - 1
        while s[1] < want:
            ok, f = s[0].read(); s[1] += 1
            if not ok: break
            s[2] = f
        return s[2]

def _sound(shots, voice, seconds, tail, tmp):
    """One evened-out track: the voice note, or the clips' own sound in the order they are cut."""
    out = tmp / "sound.wav"; total = seconds + tail
    if voice: a = ["-i", voice]; fc = "[0:a:0]aresample=48000"
    else:
        a = []; parts = []
        for i, s in enumerate(shots):
            a += ["-i", s["src"]]; sp = s.get("speed", 1); d = (s["t1"] - s["t0"]) / sp
            parts.append(f"[{i}:a]atrim={s['t0']}:{s['t1']},asetpts=PTS-STARTPTS,atempo={sp},apad,atrim=0:{d:.4f},afade=t=in:d=0.03,afade=t=out:st={max(0, d-0.04):.4f}:d=0.04[a{i}]")
        fc = ";".join(parts) + ";" + "".join(f"[a{i}]" for i in range(len(shots))) + f"concat=n={len(shots)}:v=0:a=1"
    run("ffmpeg", "-y", "-v", "error", *a, "-filter_complex", fc + f",loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,apad,atrim=0:{total}[o]", "-map", "[o]", "-ac", "2", out)
    return out

def cut(shots, out, stage, voice=None, words=(), hook=None, tail=2.6):
    """Join shots, sound, captions and the closing label. A shot without `src` is a close-up of the painting."""
    seconds = sum((s["t1"] - s["t0"]) / s.get("speed", 1) for s in shots); caps = Wd.captions(words); rd = _Reader()
    with tempfile.TemporaryDirectory() as td:
        snd = _sound(shots, voice, seconds, tail, Path(td)); F = stage.full(); bottom = H / 2 - .055 * H + H / F / 2
        lab = L.label((W, H), stage.art, int(min(bottom + 128, 1580)), with_size=stage.size_ok); ls = []; cache = {}
        with Writer(out, audio=snd) as w:
            i = 0; t_end = 0
            for s in shots:
                t_start = t_end; t_end += (s["t1"] - s["t0"]) / s.get("speed", 1)
                while i < round(t_end * FPS):
                    t = i / FPS; u = (t - t_start) / max(t_end - t_start, 1e-6)
                    if s.get("src"): f = rd.at(s["src"], s["t0"] + (t - t_start) * s.get("speed", 1))
                    else: vh = .42 - .06 * u; f = stage.view(stage.sheet, *stage.clamp(*s["at"], vh), vh)
                    if hook and i == 0: _, need = L.headline((W, H), hook, 0); ls, _ = L.headline((W, H), hook, quiet_band(f, need, PAPER))
                    if hook and t < 2.6:
                        for l in ls: f = L.over(f, l, 1 - ramp(t, 2.2, 2.6), PAPER)
                    c = next((c for c in caps if c["start"] <= t < c["end"]), None)
                    if c:
                        if c["text"] not in cache:
                            px = L.fit([c["text"]], "montserrat", 800, W - 200, 66); im = L.layer((W, H)); from PIL import ImageDraw
                            L.draw_line(ImageDraw.Draw(im), W / 2, 1420, c["text"], L.font("montserrat", 800, px), 0, L.INK + (255,), "m"); cache = {c["text"]: im}
                        f = L.over(f, cache[c["text"]], 1, PAPER)
                    w.write(f); i += 1
            for k in range(int(tail * FPS)):
                e = ramp(k / FPS, 0, .9); vh = F * (.88 + .12 * e); w.write(L.over(stage.view(stage.sheet, .5, .5 + .055 * vh, vh), lab, ramp(k / FPS, .4, .8)))
    return out

def process_reel(clips, out, stage, hook, count=8, each=1.5):
    """Silent hands-at-work footage: the best moments in order, with the real sound of the studio."""
    found = []
    for n, c in enumerate(clips): found += [(q, n, a, min(b, probe(c)["seconds"]), c) for a, b, q in moments(c, count, each)]
    best = sorted(sorted(found, key=lambda m: -m[0])[:count], key=lambda m: (m[1], m[2]))
    return cut([{"src": c, "t0": a, "t1": b} for _, _, a, b, c in best], out, stage, hook=hook)

def voice_reel(voice, words, clips, out, stage, limit=88, each=2.6):
    """His voice over his hands. With little or no footage, close-ups of the painting fill the rest."""
    end = min(limit, probe(voice)["seconds"], (words[-1]["end"] + .5) if words else limit); need = int(np.ceil(end / each)); shots = []; found = []
    if words and words[-1]["end"] > limit: words = [w for w in words if w["end"] <= limit]
    for c in clips: found += [(c, a, b) for a, b, _ in moments(c, max(1, need // len(clips) + 1), each) if b - a > .8]
    pts = stage.focus; t = 0; i = 0
    while t < end - .02:
        if i < len(found): c, a, b = found[i]; d = min(each, end - t, probe(c)["seconds"] - a, b - a); shots.append({"src": c, "t0": a, "t1": a + d})
        else: d = min(each, end - t); shots.append({"at": pts[i % len(pts)], "t0": 0, "t1": d})
        t += d; i += 1
    return cut(shots, out, stage, voice=voice, words=words)

def talk_reel(clip, words, out, stage, hook=None, limit=88):
    """Talking to camera: long pauses removed, words on screen."""
    spans = Wd.speech_spans(words, end=probe(clip)["seconds"]); keep = []; t = 0
    for a, b in spans:
        if t + b - a > limit: break
        keep.append([a, b]); t += b - a
    return cut([{"src": clip, "t0": a, "t1": b} for a, b in keep], out, stage, words=Wd.remap(words, keep), hook=hook)

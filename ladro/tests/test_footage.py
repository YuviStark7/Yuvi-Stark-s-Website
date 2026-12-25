import subprocess, cv2, numpy as np, pytest
from ladro.engine import footage as F, words as Wd
from ladro.engine.catalog import load_catalog
from ladro.engine.reels import Stage
A = load_catalog()[5]
ff = lambda *a: subprocess.run(["ffmpeg", "-y", "-v", "error", *map(str, a)], check=True)
def frames(p, *at):
    c = cv2.VideoCapture(str(p)); n = int(c.get(7)); out = []
    for i in at: c.set(1, int(i * (n - 1))); out.append(c.read()[1])
    return out
@pytest.fixture(scope="module")
def d(tmp_path_factory):
    d = tmp_path_factory.mktemp("clips"); src = "testsrc2=s=960x540:r=24:d=5"
    ff("-f", "lavfi", "-i", src, "-f", "lavfi", "-i", "sine=440:d=5", "-c:v", "libx265", "-x265-params", "log-level=error", "-pix_fmt", "yuv420p10le", "-color_trc", "arib-std-b67", "-color_primaries", "bt2020", "-colorspace", "bt2020nc", "-c:a", "aac", d / "hdr.mov")
    ff("-f", "lavfi", "-i", src, "-pix_fmt", "yuv420p", d / "p.mp4"); ff("-display_rotation", "90", "-i", d / "p.mp4", "-c", "copy", d / "rot_mute.mov")
    ff("-f", "lavfi", "-i", "sine=300:d=12", d / "voice.m4a"); return d
W12 = [{"text": f"word{i}", "start": i * .5, "end": i * .5 + .4} for i in range(22)]
def test_rotated_mute_clip_comes_out_upright(d):
    p = F.probe(d / "rot_mute.mov"); assert (p["w"], p["h"], p["audio"]) == (540, 960, False)
    q = F.probe(F.normalise(d / "rot_mute.mov", d / "c")); assert (q["w"], q["h"], q["audio"]) == (1080, 1920, True) and abs(q["seconds"] - 5) < .2
def test_iphone_hdr_becomes_ordinary_colour(d):
    n = F.normalise(d / "hdr.mov", d / "c"); q = F.probe(n); assert not q["hdr"] and (q["w"], q["h"]) == (1080, 1920); assert 20 < frames(n, .5)[0].mean() < 235
def test_unreadable_clip_is_an_error_not_a_hang(d):
    (d / "bad.mov").write_bytes(b"nope")
    with pytest.raises(Exception): F.normalise(d / "bad.mov", d / "c")
def test_voice_longer_than_footage_never_freezes_or_blacks_out(d):
    clip = F.normalise(d / "rot_mute.mov", d / "c"); o = F.voice_reel(d / "voice.m4a", W12, [clip], d / "v.mp4", Stage(A)); q = F.probe(o)
    assert abs(q["seconds"] - (11.4 + 2.6)) < .3
    f = frames(o, .5, .55, .72, .77); assert min(x.mean() for x in f) > 25 and np.abs(f[2].astype(int) - f[3]).mean() > .5
def test_pauses_are_cut():
    w = [{"text": "a", "start": 0.2, "end": .5}, {"text": "b.", "start": .6, "end": 1}, {"text": "c", "start": 4, "end": 4.5}]
    s = Wd.speech_spans(w); assert len(s) == 2; r = Wd.remap(w, s); assert len(r) == 3 and r[2]["start"] < 1.5
def test_captions_break_at_sentences_and_stay_short():
    c = Wd.captions([{"text": t, "start": i, "end": i + .9} for i, t in enumerate("He never said it. I painted what he kept inside".split())])
    assert c[0]["text"] == "He never said it." and all(len(x["text"]) <= 22 for x in c)
def test_short_clip_is_used_whole(d): assert len(F.moments(F.normalise(d / "p.mp4", d / "c"), 3, 9)) == 1
def test_process_and_talk_build(d):
    c = F.normalise(d / "hdr.mov", d / "c"); s = Stage(A); a = F.process_reel([c], d / "a.mp4", s, ["Hook"], count=2, each=1); assert abs(F.probe(a)["seconds"] - 4.6) < .2
    b = F.talk_reel(c, [w for w in W12 if w["end"] < 4], d / "b.mp4", s); assert F.probe(b)["audio"] and F.probe(b)["seconds"] > 5

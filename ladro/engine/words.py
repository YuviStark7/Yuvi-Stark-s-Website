"""Yuvi's voice, as timed words, and the captions made from it."""
import json, os, re, subprocess
from pathlib import Path

def transcribe(path, language=None, model="small"):
    """Timed words from a voice note or talking clip. Saved beside the file and never redone, so cuts stay put."""
    path = Path(path); saved = path.with_suffix(path.suffix + ".words.json")
    if saved.exists(): return json.loads(saved.read_text())
    os.environ.setdefault("HF_HUB_DISABLE_XET", "1")  # plain download; the other route is blocked in the cloud
    import numpy as np; from faster_whisper import WhisperModel
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a:0", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], check=True, capture_output=True).stdout
    segs, _ = WhisperModel(model, device="cpu", compute_type="int8").transcribe(np.frombuffer(pcm, np.float32), word_timestamps=True, language=language, vad_filter=True)
    out = [{"text": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segs for w in s.words if re.search(r"\w", w.word)]
    saved.write_text(json.dumps(out, ensure_ascii=False)); return out

def text(words): return " ".join(w["text"] for w in words)

def captions(words, max_chars=22, max_words=4, gap=0.45):
    """Short groups that break where he breathes or ends a sentence."""
    out = []; cur = []
    def close():
        if cur: out.append({"text": " ".join(w["text"] for w in cur), "start": cur[0]["start"], "end": cur[-1]["end"]}); cur.clear()
    for w in words:
        if cur and (len(" ".join(x["text"] for x in cur + [w])) > max_chars or len(cur) >= max_words or w["start"] - cur[-1]["end"] > gap): close()
        cur.append(w)
        if re.search(r"[.!?…]$", w["text"]): close()
    close()
    for a, b in zip(out, out[1:]): a["end"] = min(b["start"], a["end"] + .35)
    return out

def speech_spans(words, pause=0.6, pad=0.12, end=None):
    """The parts worth keeping: speech, with long silences cut out."""
    spans = []
    for w in words:
        if spans and w["start"] - spans[-1][1] <= pause: spans[-1][1] = w["end"]
        else: spans.append([w["start"], w["end"]])
    out = [[max(0, a - pad), b + pad] for a, b in spans]
    if end and out: out[-1][1] = min(out[-1][1], end)
    return out

def remap(words, spans):
    """Move word times onto the shortened timeline."""
    out = []; t = 0
    for a, b in spans:
        out += [{**w, "start": w["start"] - a + t, "end": w["end"] - a + t} for w in words if w["start"] >= a - 1e-6 and w["end"] <= b + 1e-6]; t += b - a
    return out

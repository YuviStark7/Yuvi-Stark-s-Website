"""One painting in, a finished and checked pack out.

  python -m ladro.engine.build --art 5 --copy copy.json [--clips a.mov b.mov] [--voice note.m4a] [--talk me.mov] [--start 2026-12-28]
"""
import argparse, json, shutil, sys
from concurrent.futures import ProcessPoolExecutor
from datetime import date, timedelta
from pathlib import Path
from . import footage as F, reels as R, schedule as S, stills, words as Wd
from .catalog import ROOT, load_catalog
from .check import check

def _job(kind, art, copy, out, extra):
    s = R.Stage(art); p = out / f"{kind}.mp4"
    if kind == "bleed": R.bleed(art, copy["hook"], p, s)
    if kind == "closer": R.closer(art, copy["closer"], p, s)
    if kind == "split": R.split(art, p, s)
    if kind == "process": F.process_reel(extra["clips"], p, s, copy["hook"])
    if kind == "voice": F.voice_reel(extra["voice"], extra["words"], extra["clips"], p, s)
    if kind == "talk": F.talk_reel(extra["talk"], extra["talk_words"], p, s)
    return kind, p.name

def build(art_id, copy, clips=(), voice=None, talk=None, start=None, packs=ROOT / "ladro/packs", say=print):
    art = load_catalog()[art_id]; cache = ROOT / "ladro/.cache/clips"; extra = {"clips": [], "voice": voice}; kinds = ["bleed", "closer", "split"]
    if voice: extra["words"] = Wd.transcribe(voice)
    if talk: extra["talk_words"] = Wd.transcribe(talk)
    heard = " ".join(Wd.text(extra[k]) for k in ("words", "talk_words") if extra.get(k)) or None
    problems = check(copy, art, heard)
    missing = [f"captions.{c}.{k}" for c in ("instagram", "tiktok", "youtube") for k in kinds + ["process"] * bool(clips) + ["voice"] * bool(voice) + ["talk"] * bool(talk) if k not in copy["captions"].get(c, {})]
    if problems or missing: raise SystemExit("Not built. Fix the words first:\n- " + "\n- ".join(problems + [f"{m}: no caption written" for m in missing]))
    for c in clips:
        try: extra["clips"].append(F.normalise(c, cache))
        except Exception as e: say(f"Skipped {Path(c).name}: could not be read ({type(e).__name__})")
    if extra["clips"]: kinds.append("process")
    if voice: kinds.append("voice")
    if talk: extra["talk"] = F.normalise(talk, cache); kinds.append("talk")
    out = Path(packs) / art.slug; tmp = out.with_name(out.name + ".building"); shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir(parents=True)
    with ProcessPoolExecutor(3) as ex:
        jobs = [ex.submit(_job, k, art, copy, tmp, extra) for k in kinds]; still = ex.submit(stills.make, art, copy, tmp)
        reels = dict(j.result() for j in jobs); st = still.result()
    taken = [p for f in Path(packs).glob("*/pack.json") if f.parent != out for p in json.loads(f.read_text())["posts"]]
    posts = S.plan(S.posts_for(art, reels, st, copy), start or date.today() + timedelta(days=1), taken)
    facts = {"id": art.id, "title": art.title, "size": art.size, "price": art.price, "year": art.year, "medium": art.medium, "url": art.url, "sold": art.sold}
    (tmp / "pack.json").write_text(json.dumps({"art": facts, "copy": copy, "waiting_for_voice": heard is None, "posts": posts}, ensure_ascii=False, indent=1))
    shutil.rmtree(out, ignore_errors=True); tmp.rename(out); say(f"{art.title}: {len(posts)} posts, {posts[0]['when'][:10]} to {posts[-1]['when'][:10]}"); return out

if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("--art", type=int, required=True); a.add_argument("--copy", required=True); a.add_argument("--clips", nargs="*", default=[])
    a.add_argument("--voice"); a.add_argument("--talk"); a.add_argument("--start", type=date.fromisoformat); n = a.parse_args()
    build(n.art, json.loads(Path(n.copy).read_text()), n.clips, n.voice, n.talk, n.start)

"""When each piece goes out. Starting times are a first guess; the weekly review moves them."""
from datetime import date, datetime, timedelta, time
from zoneinfo import ZoneInfo

ROME = ZoneInfo("Europe/Rome")
# channel and kind: weekdays (Monday is 0) and time of day in Rome
SLOTS = {
    ("instagram", "reel"): (range(7), time(19, 30)), ("instagram", "carousel"): (range(7), time(12, 30)), ("instagram", "story"): (range(7), time(9, 30)),
    ("tiktok", "reel"): (range(7), time(18, 30)), ("tiktok", "carousel"): (range(7), time(13, 0)), ("youtube", "reel"): (range(7), time(17, 30)),
    ("linkedin", "image"): ((1, 2, 3), time(8, 45)), ("substack", "note"): (range(7), time(10, 0)), ("substack", "letter"): ((6,), time(11, 0)),
}
# strongest first: his own voice and face, then his hands, then the painting alone
ORDER = ["talk", "voice", "bleed", "process", "closer", "split"]

def posts_for(art, reels, stills, copy):
    """Every post this pack holds, before dates."""
    cap = copy["captions"]; out = []
    add = lambda ch, kind, name, files, text: out.append({"art": art.id, "channel": ch, "kind": kind, "name": name, "files": files, "text": text, "sells": False})
    for name in [n for n in ORDER if n in reels]:
        for ch in ("instagram", "tiktok", "youtube"): add(ch, "reel", name, [reels[name]], cap[ch][name])
    add("instagram", "carousel", "carousel", stills["carousel"], cap["instagram"]["carousel"]); add("tiktok", "carousel", "carousel", stills["carousel"], cap["tiktok"]["carousel"])
    for f, t in zip(stills["stories"], cap["instagram_story"]): add("instagram", "story", f.split(".")[0], [f], t)
    out[-1]["sells"] = True                          # the last story is the whole work with the shop link
    # the half-ink picture is an edit, so the real painting always travels with it
    whole = stills["carousel"][-2:-1] or stills["carousel"][:1]
    add("linkedin", "image", "linkedin", stills["linkedin"] + whole, cap["linkedin"]); add("substack", "note", "note", whole, cap["substack_note"])
    if copy.get("letter"): add("substack", "letter", "letter", whole, copy["letter"]["title"]); out[-1]["tap"] = True
    for p in out:
        if p["channel"] == "youtube": p["description"] = f"{copy.get('search', {}).get('description', '')}\n\n{art.url}".strip()
    return [p for p in out if not (art.sold and p["sells"])]

def plan(posts, start: date, taken=(), every=2):
    """Give each post the first free slot. Videos of one painting stay `every` days apart on a channel."""
    used = {(p["channel"], p["when"]) for p in taken}; seen = {(p["channel"], f, p["art"]) for p in taken if p["kind"] != "story" for f in p["files"][:1]}; last = {}; done = []
    for p in posts:
        key = (p["channel"], p["files"][0], p["art"])
        if p["kind"] in ("reel", "carousel") and key in seen: continue
        seen.add(key); days, at = SLOTS[p["channel"], p["kind"]]; g = (p["channel"], p["kind"])
        d = max(start, last[g] + timedelta(days=1 if p["kind"] == "story" else every)) if g in last else start
        while d.weekday() not in days or (p["channel"], datetime.combine(d, at, ROME).isoformat()) in used: d += timedelta(days=1)
        when = datetime.combine(d, at, ROME).isoformat(); used.add((p["channel"], when)); last[g] = d; done.append({**p, "when": when})
    return sorted(done, key=lambda p: p["when"])

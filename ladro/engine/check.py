"""Nothing untrue leaves the studio. Every caption is compared with the shop list before it can be scheduled."""
import re
from .sheet import size_agrees

HYPE = r"last chance|limited time|selling fast|sells? out|hurry|don't miss|discount|\d+ ?% off|only \d+ left|award|best.?sell|investment|will (?:grow|rise) in value|collectors (?:love|are)|everyone is|viral|masterpiece"
BUYING = r"\bavailable\b|\bbuy\b|for sale|\bown (?:it|him|her|this)\b|take (?:it|him|her) home|in the shop|\bprice\b"
MEMORY = r"\bI remember|\bthat (?:night|day|year)\b|when I (?:was|painted|made|met|drew)|I (?:cried|met|loved|lost|knew)\b|years? ago|true story|my (?:mother|father|friend|ex)\b"
UNSETTLED = r"\bframed\b|\bframe included|free shipping|ships? (?:flat|worldwide)|delivery in"
LIMITS = {"instagram": 2200, "tiktok": 2200, "youtube": 100, "linkedin": 3000, "substack_note": 1000}

def all_text(node, path=""):
    if isinstance(node, str): yield path, node
    elif isinstance(node, dict):
        for k, v in node.items(): yield from all_text(v, f"{path}.{k}" if path else k)
    elif isinstance(node, list):
        if node and all(isinstance(x, str) for x in node): yield path, " ".join(node)
        else:
            for i, v in enumerate(node): yield from all_text(v, f"{path}[{i}]")

def check(copy, art, heard=None):
    """Problems found, as plain sentences. `heard` is what Yuvi said in the voice note; without it no memory may be told."""
    bad = []; listed_size_ok = size_agrees(art)
    for where, t in all_text(copy):
        if where == "art" or where.startswith("facts"): continue
        for n in re.findall(r"€\s?(\d[\d.,]*)|(\d[\d.,]*)\s?(?:€|euros?\b)", t):
            v = float((n[0] or n[1]).rstrip(".,").replace(",", ""))
            if v != art.price: bad.append(f"{where}: says €{v:g}, but the shop lists €{art.price}")
        for a, b in re.findall(r"(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)", t):
            got = {float(a.replace(",", ".")), float(b.replace(",", "."))}
            if not listed_size_ok: bad.append(f"{where}: states a size, but the photo does not match the size in the shop. Measure this one first")
            elif got != {art.w, art.h}: bad.append(f"{where}: says {a} × {b}, but the shop lists {art.size}")
        for y in re.findall(r"\b(20[12]\d)\b", t):
            if art.year and int(y) != art.year: bad.append(f"{where}: says {y}, but the work is from {art.year}")
        for rule, why in ((HYPE, "pushy or unprovable"), (UNSETTLED, "a delivery or framing promise that the site and the shop disagree on")):
            for m in re.finditer(rule, t, re.I): bad.append(f"{where}: “{m[0]}” is {why}")
        if art.sold:
            for m in re.finditer(BUYING, t, re.I): bad.append(f"{where}: “{m[0]}”, but this work is sold")
        if not heard:
            for m in re.finditer(MEMORY, t, re.I): bad.append(f"{where}: “{m[0]}” tells a memory that Yuvi has not told us")
        for u in re.findall(r"yuvistark\.com/artworks/([\w-]+)", t):
            if u != art.slug: bad.append(f"{where}: links to another painting ({u})")
        if len(re.findall(r"#\w", t)) > 5: bad.append(f"{where}: more than 5 hashtags")
        lim = LIMITS.get(where.split(".")[1] if where.startswith("captions.") and "." in where else "")
        if lim and len(t) > lim: bad.append(f"{where}: {len(t)} characters, the limit is {lim}")
    if copy.get("letter") and not heard: bad.append("letter: a letter needs Yuvi's voice note first")
    return bad

"""The shop list. index.html is the only place a price, size or title lives."""
import re, unicodedata
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = "https://yuvistark.com"

@dataclass(frozen=True)
class Artwork:
    id: int; title: str; w: float; h: float; year: int; price: int; sold: bool; technique: str
    @property
    def slug(self):
        t = unicodedata.normalize("NFD", self.title.lower())
        t = "".join(c for c in t if not unicodedata.combining(c))
        t = re.sub(r"['\u2019]", "", t).replace("&", " and ")
        return re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    @property
    def url(self): return f"{SITE}/artworks/{self.slug}/"
    @property
    def image(self): return ROOT / "shop" / "f" / f"{self.id}.jpg"
    @property
    def size(self): return f"{self.w:g} × {self.h:g} cm"
    @property
    def medium(self):
        return {"Watercolors & Alcohol based Markers": "Watercolour and alcohol markers on paper",
                "Watercolors": "Watercolour on paper", "Alcohol Based Markers": "Alcohol markers on paper",
                "Indian Ink": "Indian ink on paper"}.get(self.technique, self.technique)

ROW = re.compile(r"^\s*\[\s*(\d+),\s*'((?:\\'|[^'])*)',\s*([\d.]+),\s*([\d.]+),\s*(\d{4}|null),\s*(\d+),\s*(true|false)(?:,\s*'((?:\\'|[^'])*)')?", re.M)

def load_catalog(root=ROOT):
    s = (Path(root) / "index.html").read_text(encoding="utf-8")
    block = s[s.index("const ARTWORK_ROWS"):]; block = block[:block.index("\n];")]
    out = {}
    for i, t, w, h, y, p, sold, tech in ROW.findall(block):
        out[int(i)] = Artwork(int(i), t.replace("\\'", "'"), float(w), float(h),
                              0 if y == "null" else int(y), int(p), sold == "true", tech or "Mixed media on paper")
    return out

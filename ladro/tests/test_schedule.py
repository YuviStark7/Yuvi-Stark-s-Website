from datetime import date
from ladro.engine.catalog import load_catalog
from ladro.engine.schedule import posts_for, plan
C = load_catalog(); R = {k: k + ".mp4" for k in ("bleed", "closer", "split", "process", "voice", "talk")}
st = {"carousel": ["carousel-1.jpg"], "stories": ["story-1.jpg", "story-2.jpg", "story-3.jpg"], "linkedin": ["linkedin.jpg"]}
cp = {"captions": {**{ch: {k: "x" for k in [*R, "carousel"]} for ch in ("instagram", "tiktok", "youtube")}, "instagram_story": ["a", "b", "c"], "linkedin": "l", "substack_note": "n"}}
def test_all_material_makes_about_25(): assert len(posts_for(C[5], R, st, cp)) == 25
def test_photo_only_makes_16(): assert len(posts_for(C[5], {k: R[k] for k in ("bleed", "closer", "split")}, st, cp)) == 16
def test_no_clash_and_no_repeat():
    a = plan(posts_for(C[5], R, st, cp), date(2026, 12, 28)); b = plan(posts_for(C[1], R, st, cp), date(2026, 12, 28), taken=a); al = a + b
    assert len({(p["channel"], p["when"]) for p in al}) == len(al) == 50
    assert plan([p for p in posts_for(C[5], R, st, cp) if p["kind"] == "reel"], date(2027, 2, 1), taken=a) == []
def test_sold_work_gets_no_selling_post(): assert not any(p["sells"] for p in posts_for(C[3], R, st, cp))
def test_voice_goes_first(): assert plan(posts_for(C[5], R, st, cp), date(2026, 12, 28))  and [p["name"] for p in posts_for(C[5], R, st, cp)][0] == "talk"
def test_linkedin_on_workdays():
    from datetime import datetime
    assert all(datetime.fromisoformat(p["when"]).weekday() in (1, 2, 3) for p in plan(posts_for(C[5], R, st, cp), date(2026, 12, 25)) if p["channel"] == "linkedin")
def test_the_edited_picture_never_travels_alone():
    s = {**st, "carousel": [f"carousel-{i}.jpg" for i in range(1, 6)]}
    for p in posts_for(C[5], R, s, cp):
        if "linkedin.jpg" in p["files"]: assert "carousel-4.jpg" in p["files"]

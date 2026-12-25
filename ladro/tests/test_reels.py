import cv2, pytest
from ladro.engine import reels as R, footage as F
from ladro.engine.catalog import load_catalog
C = load_catalog()
@pytest.mark.parametrize("i", [20, 14])              # a landscape sheet, and one with no hand-picked focus
def test_bleed(i, tmp_path):
    p = R.bleed(C[i], C[i].title.split(), tmp_path / "x.mp4"); q = F.probe(p); assert (q["w"], q["h"], q["audio"]) == (1080, 1920, True) and abs(q["seconds"] - 9) < .1
    c = cv2.VideoCapture(str(p)); assert c.get(5) == 30; a = c.read()[1]; c.set(1, 268); b = c.read()[1]; assert a.std() > 15 and b.mean() > 120

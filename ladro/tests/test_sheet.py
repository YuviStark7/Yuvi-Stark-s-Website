import cv2, numpy as np
from ladro.engine.catalog import load_catalog
from ladro.engine.sheet import load_sheet, ink_layer, size_agrees
C = load_catalog()
def test_only_the_three_known_listings_disagree():
    # 3 and 15 measure close to A4, and 12 is a landscape listed as a portrait.
    # When the shop list is corrected this set shrinks: update it then.
    assert {i for i in C if not size_agrees(C[i])} == {3, 12, 15}
def test_ink_has_no_colour():
    s = load_sheet(C[5].image); k = ink_layer(s)
    chroma = lambda x: np.abs(cv2.cvtColor(x, cv2.COLOR_BGR2LAB)[..., 1:].astype(int) - 128).max(2)
    assert np.percentile(chroma(k), 99) < np.percentile(chroma(s), 99) * 0.5

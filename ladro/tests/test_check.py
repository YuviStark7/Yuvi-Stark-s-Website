import pytest
from ladro.engine.catalog import load_catalog
from ladro.engine.check import check
C = load_catalog(); five, sold, odd = C[5], C[3], C[12]
c = lambda t, **k: {"captions": {"instagram": {"bleed": t}}, **k}
def test_true_caption_passes(): assert check(c("2022. 21 × 29.8 cm. €250. yuvistark.com/artworks/it-wasnt-supposed-to-hurt-this-much/"), five) == []
@pytest.mark.parametrize("t", ["Now €200", "200 euro", "30 x 40 cm", "Painted in 2021", "Last chance!", "Only 1 left", "Supplied framed", "I remember that night", "yuvistark.com/artworks/anemoia/", "#a #b #c #d #e #f"])
def test_untrue_or_pushy_is_refused(t): assert check(c(t), five)
def test_memory_allowed_when_he_said_it(): assert check(c("I remember him."), five, heard="I remember him") == []
def test_sold_is_never_offered(): assert check(c("Still available"), sold) and not check(c("In a private home now."), sold)
def test_doubtful_size_is_never_stated(): assert check(c("21 × 29.8 cm"), odd)
def test_letter_needs_his_voice(): assert check(c("Look.", letter={"title": "a", "body": "b"}), five)
def test_long_youtube_title(): assert check({"captions": {"youtube": {"bleed": "x" * 101}}}, five)

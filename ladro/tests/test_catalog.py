from ladro.engine.catalog import load_catalog
C = load_catalog()
def test_all_works(): assert len(C) == 24
def test_sold(): assert [a.id for a in C.values() if a.sold] == [3]
def test_apostrophe(): assert C[5].title == "It Wasn't Supposed to Hurt This Much"
def test_facts(): assert (C[5].price, C[5].size, C[5].year) == (250, "21 × 29.8 cm", 2022)
def test_images_and_pages():
    from ladro.engine.catalog import ROOT
    for a in C.values():
        assert a.image.exists()
        assert (ROOT / "artworks" / a.slug / "index.html").exists(), a.slug

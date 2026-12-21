from app.geography.overseas_subdivisions import (
    extract_overseas_subdivision,
    get_overseas_polling_targets,
)


def test_overseas_subdivision_extraction_specific_cities():
    st, city = extract_overseas_subdivision("AE", "Emaar unveils tower in Downtown Dubai")
    assert st == "Dubai"
    assert city == "Downtown Dubai"

    st, city = extract_overseas_subdivision("US", "Office leasing rebounds across Manhattan towers")
    assert st == "New York"
    assert city == "Manhattan"

    st, city = extract_overseas_subdivision("GB", "Build-to-rent pipeline expands in Manchester")
    assert st == "England"
    assert city == "Manchester"

    st, city = extract_overseas_subdivision("PT", "Portugal: Lisbon Is on the International Capital Radar")
    assert st == "Lisbon Region"
    assert city == "Lisbon"


def test_overseas_subdivision_extraction_defaults_and_isolation():
    st, city = extract_overseas_subdivision("IN", "Chennai metro corridor expands")
    assert st is None
    assert city is None

    st, city = extract_overseas_subdivision("SG", "New REIT guidelines issued nationally")
    assert (st, city) == (None, None)
    assert extract_overseas_subdivision("US", "National property prices rise") == (None, None)
    assert extract_overseas_subdivision("US", "California housing demand grows") == ("California", None)
    assert extract_overseas_subdivision("ZW", "New mortgage rules") == (None, None)

    st, city = extract_overseas_subdivision("ZZ", "Luxury prime villas surge across London and Canary Wharf")
    assert st == "England"
    assert city in ("Canary Wharf", "London")

    targets = get_overseas_polling_targets()
    assert len(targets) >= 50

import io
import json
import zipfile
from collections import Counter

import pytest

from importer import ImportFileError, detect_brand, enrich, load_registry, parse_file, plan_merge
from services import bundled_stations

GPX = """<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1">
<wpt lat="31.25323" lon="34.76994"><name>פז בדיקה</name><desc>LPG: 4.22 ILS (02.12.2026)</desc></wpt>
<wpt lat="51.0" lon="0.1"><name>London</name></wpt>
<wpt lat="32.0" lon="34.8"><name>מיקה - Temporarily out of order - 11.12.2026</name></wpt></gpx>""".encode()


def station(**fields):
    base = {"name": "A", "brand": "Paz", "lat": 32.0, "lng": 34.8, "location_verified": True}
    return base | fields


def test_gpx_price_date_status_and_foreign_points():
    found, skipped = parse_file("x.gpx", GPX)
    assert skipped == 1
    assert (found[0]["brand"], found[0]["price_ils"], found[0]["last_updated"]) == ("Paz", 4.22, "02.12.2026")
    assert (found[1]["name"], found[1]["status"]) == ("מיקה", "Temporarily out of order")


def test_zip_kml_and_garmin_csv():
    kml = b"""<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>All</name><Placemark><name>Ten X</name>
    <Point><coordinates>34.8,32.1,0</coordinates></Point></Placemark></Document></kml>"""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("instructions.txt", "hi")
        archive.writestr("a.kml", kml)
    (item,), _ = parse_file("a.zip", buffer.getvalue())
    assert (item["name"], item["lat"], item["lng"], item["brand"]) == ("Ten X", 32.1, 34.8, "Ten")
    (item,), _ = parse_file("a.csv", 'לא,34.8\n34.8,32.1,"Sonol, X",note\n'.encode())
    assert (item["name"], item["lat"], item["brand"]) == ("Sonol, X", 32.1, "Sonol")


@pytest.mark.parametrize(
    ("name", "data", "code"),
    [
        ("a.txt", b"x", "unsupported_file"),
        ("a.gpx", b"<gpx", "broken_file"),
        ("a.gpx", b"<gpx/>", "no_stations"),
        ("a.gpx", b'<!DOCTYPE a [<!ENTITY b "c">]><gpx>&b;</gpx>', "broken_file"),
        ("a.json", b"{}", "unsupported_file"),
    ],
)
def test_bad_files(name, data, code):
    with pytest.raises(ImportFileError, match=code):
        parse_file(name, data)


def test_brand_needs_a_whole_word():
    assert detect_brand("Kitten") == "Private"
    assert detect_brand("Dor Alon Bel") == "Dor Alon"


def test_older_price_never_replaces_newer():
    old = station(price_ils=4.0, last_updated="01.12.2026")
    assert plan_merge([old], [station(price_ils=3.0, last_updated="01.01.2026")]) == ([], {})
    assert plan_merge([old], [station(price_ils=3.0)]) == ([], {})
    _, updates = plan_merge([old], [station(price_ils=5.0, last_updated="02.12.2026")])
    assert updates == {"A": {"price_ils": 5.0, "last_updated": "02.12.2026"}}


def test_approximate_station_moves_but_exact_does_not():
    new = station(name="B", lat=32.01, address="New")
    added, updates = plan_merge([station(location_verified=False, address="Old")], [new])
    assert not added
    assert updates["A"]["lat"] == 32.01 and updates["A"]["address"] == "New"
    added, updates = plan_merge([station()], [new])
    assert [item["name"] for item in added] == ["B"] and not updates


def test_different_brands_next_door_stay_separate_and_names_are_unique():
    added, _ = plan_merge([station()], [station(name="A2", brand="Tapuz")])
    assert len(added) == 1
    far = [station(name="דלק", brand="Delek", lat=30 + i, city_he=city) for i, city in enumerate(("א", "ב", "ב"))]
    names = [item["name"] for item in plan_merge([], far)[0]]
    assert names == ["דלק", "דלק, ב", "דלק, ב (2)"]


def test_registry_fills_city():
    found, _ = parse_file("x.gpx", GPX)
    filled = enrich(found[0], load_registry())
    assert filled["station_number"] == 1644 and filled["city_he"] == "באר שבע"


def test_bundled_list_is_clean_and_loading_twice_changes_nothing():
    stations = bundled_stations()
    assert max(Counter(item["name"] for item in stations).values()) == 1
    numbers = [item["station_number"] for item in stations if item["station_number"]]
    assert len(set(numbers)) == len(numbers)
    assert plan_merge(stations, json.loads(json.dumps(stations))) == ([], {})


def test_newer_price_clears_an_old_warning():
    old = station(price_ils=4.0, last_updated="01.12.2026", status="Temporarily out of order")
    _, updates = plan_merge([old], [station(price_ils=5.0, last_updated="02.12.2026")])
    assert updates["A"]["status"] is None


def test_mark_lost_by_the_first_version_comes_back_and_prevents_a_copy():
    old = station(location_verified=None)
    _, updates = plan_merge([old], [station(location_verified=False)])
    assert updates == {"A": {"location_verified": False}}
    added, _ = plan_merge([old | updates["A"]], [station(name="B", lat=32.01)])
    assert not added


def test_town_comes_from_a_neighbour_of_another_brand():
    filled = enrich(station(brand="Bel", lat=31.2545, lng=34.7715), load_registry())
    assert filled["city_he"] == "באר שבע" and filled["brand"] == "Bel" and not filled.get("station_number")

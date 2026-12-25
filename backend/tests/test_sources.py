import json
from datetime import date

import pytest
from pydantic import ValidationError

import sources
from importer import match_stations
from schemas import ChainPriceEntry
from sources import SourceChanged

DELEK = """<p>עודכן בתאריך : 02/12/2026</p><div>גפ"מ אוטומטיבי</div></td><td><div>₪4.36 <span>לליטר</span>"""


def test_delek_page():
    delek = sources.parse_delek(DELEK)
    assert (delek.price, delek.date, delek.kind) == (4.36, date(2026, 12, 2), "list")


def test_changed_page_is_an_error_not_a_guess():
    # Also what a "prove you are not a robot" page looks like.
    with pytest.raises(SourceChanged):
        sources.parse_delek("<html>new design</html>")


def test_unlikely_price_is_refused():
    with pytest.raises(SourceChanged):
        sources.parse_delek(DELEK.replace("4.36", "436"))


def test_typed_chain_price_is_checked():
    assert ChainPriceEntry(source="paz", price=4.53, date="2026-12-01").eilat is None
    for wrong in ({"price": 45}, {"date": "2999-01-01"}, {"source": "delek"}):
        with pytest.raises(ValidationError):
            ChainPriceEntry(**{"source": "paz", "price": 4.53, "date": "2026-12-01"} | wrong)


def test_same_spot_matches_despite_brand_only_when_asked():
    old = [{"name": "Afikim", "brand": "Gaz Yagal", "lat": 32.678668, "lng": 35.579595}]
    near = {"name": "x", "brand": "Delek", "lat": 32.678721, "lng": 35.579995}
    assert match_stations(old, [near], same_spot=True) == {0: 0}
    assert match_stations(old, [near]) == {}
    assert match_stations(old, [near | {"lat": 32.6795}], same_spot=True) == {}


def sheet(rows):
    labels = ["gc", "-", "שם התחנה", "מחיר ", "מעודכן לתאריך", "coords (Latitude,Longitude)", "מחיר משוער",
              "האם יש גז?", "תאריך ושעת דיווח", "שעות א-ה", "שעות שישי וערב חג", "שעות שבת וחג"]  # fmt: skip
    table = {"cols": [{"label": x} for x in labels], "rows": [{"c": [v and {"v": v} for v in row]} for row in rows]}
    return "/*O_o*/\ngoogle.visualization.Query.setResponse(" + json.dumps({"table": table}) + ");"


def test_community_sheet():
    good = ["צפון", "דימונה", "פז", 4.5, "Date(2025,0,9)", "31.06, 35.01", 4.6, "X", "Date(2025,1,3,4,5,6)", "06-22", None, "סגור"]
    legend = [None, "ממוצע", "₪4.48"] + [None] * 9
    future = good[:4] + ["Date(2999,0,1)"] + good[5:]
    items = sources.parse_community(sheet([good] * 20 + [legend, future]))
    assert len(items) == 21
    first = items[0]
    assert first.station["name"] == "פז, דימונה" and first.station["brand"] == "Paz"
    assert first.prices[0] == ("pump", 4.5, date(2025, 1, 9)) and first.prices[1][:2] == ("estimate", 4.6)
    assert first.details["gas_available"] is False and first.details["gas_date"] == date(2025, 2, 3)
    assert first.details["hours_saturday"] == "סגור" and "hours_friday" not in first.details
    assert [kind for kind, *_ in items[20].prices] == ["estimate"]
    with pytest.raises(SourceChanged):
        sources.parse_community(sheet([good]))

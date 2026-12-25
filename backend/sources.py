"""Price sources: fixed public addresses and pure parsers. A page that changed raises `SourceChanged`."""

import html
import json
import re
from dataclasses import dataclass, field
from datetime import date
from typing import Any, Optional

from importer import detect_brand, parse_date

LPG = r"גפ[\"״'׳]{1,2}[מם]"
# Israel's southern tip is free of VAT and has its own prices.
EILAT_LAT = 29.7


class SourceChanged(ValueError):
    pass


@dataclass
class ChainPrice:
    brand: str
    kind: str
    price: float
    date: date
    eilat: Optional[float] = None


@dataclass
class CommunityStation:
    station: dict[str, Any]
    # (kind, price, date)
    prices: list[tuple[str, float, date]] = field(default_factory=list)
    details: dict[str, Any] = field(default_factory=dict)


def _amount(value: Any) -> float:
    price = float(value)
    if not 1 <= price <= 15:
        raise SourceChanged(f"unlikely price {price}")
    return price


def _find(pattern: str, page: str) -> re.Match:
    match = re.search(pattern, page, re.DOTALL)
    if not match:
        raise SourceChanged(pattern)
    return match


def _date(value: str) -> date:
    found = parse_date(value)
    if not found:
        raise SourceChanged("no date")
    return found


def parse_delek(page: str) -> ChainPrice:
    page = html.unescape(page)
    row = _find(rf"{LPG} אוטומטיבי.{{0,600}}?₪\s*([\d.]+)", page)
    return ChainPrice("Delek", "list", _amount(row[1]), _date(_find(r"עודכן בתאריך\s*:\s*([\d/]+)", page)[1]))


def _gviz_date(value: Any) -> Optional[date]:
    match = re.match(r"Date\((\d+),(\d+),(\d+)", str(value or ""))
    # Months in this format start from zero.
    return date(int(match[1]), int(match[2]) + 1, int(match[3])) if match else None


def parse_community(page: str) -> list[CommunityStation]:
    try:
        table = json.loads(page[page.index("{") : page.rindex("}") + 1])["table"]
        labels = [(column.get("label") or "").strip() for column in table["cols"]]
    except (ValueError, KeyError, TypeError) as error:
        raise SourceChanged("table") from error

    def column(label: str) -> int:
        if label not in labels:
            raise SourceChanged(label)
        return labels.index(label)

    at = {
        "name": column("שם התחנה"), "price": column("מחיר"), "date": column("מעודכן לתאריך"),
        "coords": column("coords (Latitude,Longitude)"), "estimate": column("מחיר משוער"),
        "gas": column("האם יש גז?"), "gas_date": column("תאריך ושעת דיווח"),
        "hours_week": column("שעות א-ה"), "hours_friday": column("שעות שישי וערב חג"),
        "hours_saturday": column("שעות שבת וחג"),
    }  # fmt: skip
    today = date.today()
    found = []
    for row in table["rows"]:
        cells = row["c"]

        def cell(name: str) -> Any:
            index = at[name]
            return (cells[index] or {}).get("v") if index < len(cells) else None

        try:
            lat, lng = (float(part) for part in str(cell("coords")).split(","))
        except ValueError:
            continue  # Legend and totals live in the same sheet.
        name = str(cell("name") or "").strip()
        if not name or not (29 <= lat <= 34 and 33.9 <= lng <= 36.5):
            continue
        # The town is the unnamed second column.
        city = re.sub(r"\s+", " ", str((cells[1] or {}).get("v") or "")).strip()
        full = name if not city or city in name else f"{name}, {city}"
        station = {
            "name": full[:200], "name_he": full[:200], "city_he": city[:200], "city_en": "", "address": "",
            "brand": detect_brand(name), "lat": lat, "lng": lng, "location_verified": True,
            "source_refs": "community",
        }  # fmt: skip
        item = CommunityStation(station)
        seen = _gviz_date(cell("date"))
        price, estimate = cell("price"), cell("estimate")
        if isinstance(price, (int, float)) and 1 <= price <= 15 and seen and seen <= today:
            item.prices.append(("pump", float(price), seen))
        if isinstance(estimate, (int, float)) and 1 <= estimate <= 15:
            item.prices.append(("estimate", round(float(estimate), 2), today))
        for key in ("hours_week", "hours_friday", "hours_saturday"):
            if isinstance(cell(key), str) and cell(key).strip():
                item.details[key] = cell(key).strip()[:100]
        gas, gas_date = str(cell("gas") or "").strip().upper(), _gviz_date(cell("gas_date"))
        if gas in ("V", "X") and gas_date:
            item.details |= {"gas_available": gas == "V", "gas_date": gas_date}
        found.append(item)
    if len(found) < 20:
        raise SourceChanged("too few stations")
    return found


DELEK_URL = "https://delek.co.il/%D7%9E%D7%97%D7%99%D7%A8%D7%95%D7%9F/"
# These sites turn programs away, so a person reads the page and types the price in: brand and kind.
TYPED_CHAINS = {"paz": ("Paz", "list"), "dor-alon": ("Dor Alon", "max")}
COMMUNITY_URL = (
    "https://docs.google.com/spreadsheets/d/1FDx3CdFpCLxQAKFRqQ1DpiF8l6k46L6M6hWoahuGB30/gviz/tq?tqx=out:json"
)

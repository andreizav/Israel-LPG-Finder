"""Reads station files (GPX, KML, CSV, JSON or a ZIP of one of them) and merges them into the list.

Pure functions only: no database and no network, so every rule here is covered by tests.
"""

import csv
import io
import json
import math
import re
import zipfile
from datetime import date, datetime
from functools import lru_cache
from pathlib import Path
from typing import Any, Iterable, Optional

from defusedxml import ElementTree
from pydantic import ValidationError

from schemas import DATE_FORMAT, StationCreate

MAX_FILE_BYTES = 5 * 1024 * 1024
MAX_UNPACKED_BYTES = 20 * 1024 * 1024
MAX_STATIONS = 5000
SUPPORTED = (".gpx", ".kml", ".csv", ".json")

SAME_PLACE_KM = 0.3
# With `same_spot` the brand may differ this close: lists disagree about owners.
SAME_SPOT_KM = 0.05
# A station whose point is approximate may be this far from its real place, if the brand agrees.
APPROXIMATE_KM = 3.0
REGISTRY_KM = 0.2
# The nearest registered station of any brand still tells the town.
TOWN_KM = 2.0

BRANDS = (
    ("Dor Alon", ("dor alon", "alonit", "דור אלון", "דור-אלון", "אלונית")),
    ("Sonol", ("sonol", "סונול")),
    ("Mika", ("mika", "מיקה")),
    ("Tapuz", ("tapuz", "תפוז")),
    ("Yaad", ("yaad", "יעד")),
    ("Delek", ("delek", "דלק")),
    ("Paz", ("paz", "yellow", "פז", "ילו")),
    ("Ten", ("ten", "טן")),
    ("Pai", ("pai", "פאי")),
    ("Bel", ("bel", "בל")),
)
UNKNOWN_BRAND = "Private"

DATE_RE = re.compile(r"\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b|\b(\d{4})-(\d{2})-(\d{2})\b")
PRICE_RE = re.compile(
    r"(?:(?:ILS|NIS|₪)\s*[:=]?\s*(\d{1,2}(?:[.,]\d{1,3})?))|(?:(\d{1,2}(?:[.,]\d{1,3})?)\s*(?:ILS|NIS|₪))|"
    r"(?:(?:price|LPG)\s*[:=]\s*(\d{1,2}[.,]\d{1,3}))",
    re.IGNORECASE,
)
OUT_OF_ORDER_RE = re.compile(r"\s*-?\s*(temporarily out of order)(?:\s*-\s*[\d.]+)?\s*", re.IGNORECASE)


class ImportFileError(ValueError):
    """The file cannot be read; the message is a stable code for the client."""


def distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    a, b = math.radians(lat1), math.radians(lat2)
    h = (
        math.sin((b - a) / 2) ** 2
        + math.cos(a) * math.cos(b) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    )
    return 12742 * math.asin(math.sqrt(h))


def detect_brand(text: str) -> str:
    low = text.lower()
    for brand, words in BRANDS:
        if any(re.search(rf"(?<!\w){re.escape(word)}(?!\w)", low) for word in words):
            return brand
    return UNKNOWN_BRAND


def parse_date(value: Optional[str]) -> Optional[date]:
    match = DATE_RE.search(value or "")
    if not match:
        return None
    day, month, year, iso_year, iso_month, iso_day = match.groups()
    try:
        if year:
            return date(int(year), int(month), int(day))
        return date(int(iso_year), int(iso_month), int(iso_day))
    except ValueError:
        return None


def _price(text: str) -> Optional[float]:
    match = PRICE_RE.search(text)
    if not match:
        return None
    return float(next(group for group in match.groups() if group).replace(",", "."))


def _station(name: str, lat: Any, lng: Any, notes: str = "") -> dict[str, Any]:
    name = re.sub(r"\s+", " ", name).strip()
    status = None
    if OUT_OF_ORDER_RE.search(name):
        status = "Temporarily out of order"
        name = OUT_OF_ORDER_RE.sub(" ", name).strip(" -")
    everything = f"{name}\n{notes}"
    price = _price(everything)
    updated = parse_date(notes) if price else None
    return {
        "name": name,
        "brand": detect_brand(name),
        "lat": lat,
        "lng": lng,
        "status": status,
        "price_ils": price,
        "last_updated": updated.strftime(DATE_FORMAT) if updated else None,
        "location_verified": True,
        "source_refs": "import",
    }


def _local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower()


def _child_text(node: Any, *names: str) -> str:
    return "\n".join((c.text or "").strip() for c in node.iter() if _local(c.tag) in names and c.text)


def _xml(data: bytes) -> list[dict[str, Any]]:
    root = ElementTree.fromstring(data)
    found = []
    for node in root.iter():
        tag = _local(node.tag)
        if tag == "wpt":
            notes = _child_text(node, "desc", "cmt")
            found.append(_station(_child_text(node, "name"), node.get("lat"), node.get("lon"), notes))
        elif tag == "placemark":
            point = _child_text(node, "coordinates").split(",")
            if len(point) >= 2:
                title = next((c.text or "" for c in node if _local(c.tag) == "name"), "")
                notes = _child_text(node, "description", "address")
                found.append(_station(title, point[1].strip(), point[0].strip(), notes))
    return found


def _csv(text: str) -> list[dict[str, Any]]:
    rows = [row for row in csv.reader(io.StringIO(text)) if any(cell.strip() for cell in row)]
    if not rows:
        return []
    header = [cell.strip().lower() for cell in rows[0]]
    lat = next((i for i, c in enumerate(header) if c in ("lat", "latitude")), None)
    lng = next((i for i, c in enumerate(header) if c in ("lng", "lon", "longitude")), None)
    if lat is not None and lng is not None:
        columns = {c: i for i, c in enumerate(header) if c in StationCreate.model_fields}
        name = columns.get("name", next((i for i in range(len(header)) if i not in (lat, lng)), 0))
        found = []
        for row in rows[1:]:
            if len(row) <= max(lat, lng, name):
                continue
            item = _station(row[name], row[lat], row[lng], " ".join(row))
            item |= {c: row[i].strip() for c, i in columns.items() if i < len(row) and row[i].strip()}
            found.append(item)
        return found
    # Garmin POI Loader: longitude, latitude, name, notes; no header.
    return [_station(row[2], row[1], row[0], " ".join(row[2:])) for row in rows if len(row) >= 3]


def _json(text: str) -> list[dict[str, Any]]:
    data = json.loads(text)
    if isinstance(data, dict) and data.get("type") == "FeatureCollection":
        found = []
        for feature in data.get("features") or []:
            props = feature.get("properties") or {}
            lng, lat = (feature.get("geometry") or {}).get("coordinates", [None, None])[:2]
            item = _station(str(props.get("name") or props.get("name_he") or ""), lat, lng)
            item |= {k: v for k, v in props.items() if k in StationCreate.model_fields and v is not None}
            found.append(item)
        return found
    if isinstance(data, list):
        return [item for item in data if isinstance(item, dict)]
    raise ImportFileError("unsupported_file")


def _unzip(data: bytes) -> tuple[str, bytes]:
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for suffix in SUPPORTED:
            for info in archive.infolist():
                if info.filename.lower().endswith(suffix) and not info.filename.startswith("__MACOSX"):
                    # Bounded read: the size declared in the archive cannot be trusted.
                    with archive.open(info) as member:
                        content = member.read(MAX_UNPACKED_BYTES + 1)
                    if len(content) > MAX_UNPACKED_BYTES:
                        raise ImportFileError("file_too_large")
                    return info.filename, content
    raise ImportFileError("unsupported_file")


def parse_file(filename: str, data: bytes) -> tuple[list[dict[str, Any]], int]:
    """Returns valid stations and the number of rows that had to be skipped."""
    try:
        if data[:4] == b"PK\x03\x04":
            filename, data = _unzip(data)
        suffix = Path(filename).suffix.lower()
        if suffix in (".gpx", ".kml"):
            raw = _xml(data)
        elif suffix in (".csv", ".json"):
            try:
                text = data.decode("utf-8-sig")
            except UnicodeDecodeError:
                text = data.decode("cp1255")
            raw = _csv(text) if suffix == ".csv" else _json(text)
        else:
            raise ImportFileError("unsupported_file")
    except ImportFileError:
        raise
    except Exception as error:  # Any parser failure means the same thing to the user.
        raise ImportFileError("broken_file") from error
    if len(raw) > MAX_STATIONS:
        raise ImportFileError("file_too_large")

    stations, skipped = [], 0
    for item in raw:
        try:
            stations.append(StationCreate(**item).model_dump())
        except (ValidationError, TypeError):
            skipped += 1
    if not stations:
        raise ImportFileError("no_stations")
    return stations, skipped


@lru_cache(maxsize=1)
def load_registry() -> list[dict[str, Any]]:
    path = Path(__file__).with_name("fuel_registry.json")
    return json.loads(path.read_text(encoding="utf-8"))


def enrich(station: dict[str, Any], registry: Iterable[dict[str, Any]]) -> dict[str, Any]:
    """Fills an empty city, address and phone from the official register; given values stay."""
    if station.get("city_he") and station.get("address"):
        return station
    known_brand = station["brand"] != UNKNOWN_BRAND
    best, best_km = None, REGISTRY_KM
    town, town_km = "", TOWN_KM
    for row in registry:
        if abs(row["lat"] - station["lat"]) > 0.02:
            continue
        km = distance_km(station["lat"], station["lng"], row["lat"], row["lng"])
        if km <= town_km:
            town, town_km = row["city"], km
        if km <= best_km and (not known_brand or row["brand"] == station["brand"]):
            best, best_km = row, km
    if not best:
        return station | {"city_he": station.get("city_he") or town}
    return station | {
        "city_he": station.get("city_he") or best["city"],
        "address": station.get("address") or best["address"],
        "phone": station.get("phone") or best["phone"],
        "station_number": station.get("station_number") or best["number"],
        "brand": station["brand"] if known_brand else best["brand"],
    }


def _candidates(existing: list[dict], incoming: list[dict], same_spot: bool) -> list[tuple[float, int, int]]:
    pairs = []
    for i, new in enumerate(incoming):
        for j, old in enumerate(existing):
            km = distance_km(new["lat"], new["lng"], old["lat"], old["lng"])
            same_brand = new["brand"] == old["brand"]
            compatible = same_brand or UNKNOWN_BRAND in (new["brand"], old["brand"])
            if new["name"] == old["name"]:
                pairs.append((-1.0, i, j))
            elif compatible and km <= SAME_PLACE_KM:
                pairs.append((km, i, j))
            elif same_spot and km <= SAME_SPOT_KM:
                pairs.append((SAME_PLACE_KM + km, i, j))
            elif same_brand and new["brand"] != UNKNOWN_BRAND and km <= APPROXIMATE_KM:
                if old.get("location_verified") is False:
                    pairs.append((km, i, j))
    return sorted(pairs)


def merge_station(old: dict[str, Any], new: dict[str, Any]) -> dict[str, Any]:
    """Fields of `old` to change. A price is replaced only by a price that is not older."""
    changes: dict[str, Any] = {}
    if new.get("price_ils"):
        old_date, new_date = parse_date(old.get("last_updated")), parse_date(new.get("last_updated"))
        if not old.get("price_ils") or (new_date and (not old_date or new_date >= old_date)):
            changes |= {"price_ils": new["price_ils"], "last_updated": new.get("last_updated")}
            # A later price without a warning means the station works again.
            if old.get("status") and new_date and old_date and new_date > old_date:
                changes["status"] = None
    if new.get("location_verified") and old.get("location_verified") is not True:
        # The old address belongs to the old point, so both move together.
        for field in ("lat", "lng", "location_verified", "address", "city_he", "station_number"):
            if new.get(field):
                changes[field] = new[field]
    elif new.get("location_verified") is False and old.get("location_verified") is None:
        # Rows of the first version have no mark; without it an exact copy would be added beside them.
        changes["location_verified"] = False
    if new.get("status"):
        changes["status"] = new["status"]
    for field in ("name_he", "city_he", "city_en", "address", "phone", "station_number", "source_refs"):
        if not old.get(field) and new.get(field) and field not in changes:
            changes[field] = new[field]
    return {field: value for field, value in changes.items() if old.get(field) != value}


def match_stations(
    existing: list[dict[str, Any]], incoming: list[dict[str, Any]], same_spot: bool = False
) -> dict[int, int]:
    """Pairs of indexes, incoming to existing; each station is used once, the closest pair first."""
    matches: dict[int, int] = {}
    used: set[int] = set()
    for _, i, j in _candidates(existing, incoming, same_spot):
        if i not in matches and j not in used:
            matches[i] = j
            used.add(j)
    return matches


def plan_merge(
    existing: list[dict[str, Any]], incoming: list[dict[str, Any]], same_spot: bool = False
) -> tuple[list[dict], dict[str, dict]]:
    """Returns stations to add and changes by station name. Nothing is ever removed."""
    matches = match_stations(existing, incoming, same_spot)
    names = {station["name"] for station in existing}
    added, updates = [], {}
    for i, new in enumerate(incoming):
        if i in matches:
            old = existing[matches[i]]
            changes = merge_station(old, new)
            if changes:
                updates[old["name"]] = changes
            continue
        # The name is the key, and real files contain several stations called just "דלק".
        base = new["name"]
        label = base if base not in names or not new.get("city_he") else f"{base}, {new['city_he']}"
        name, number = label, 2
        while name in names:
            name, number = f"{label} ({number})", number + 1
        names.add(name)
        added.append(new | {"name": name})
    return added, updates

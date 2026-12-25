"""Prices from several sources: collecting them on request and attaching them to stations."""

import asyncio
import logging
import time
from datetime import date, datetime, timezone
from typing import Any, Iterable

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

import sources
from database import get_db
from importer import enrich, load_registry, match_stations, plan_merge
from models import Station, StationPrice
from schemas import DATE_FORMAT, ChainPriceEntry, PriceResponse, SourceReport, StationResponse
from services import station_rows

log = logging.getLogger("uvicorn.error")
router = APIRouter(prefix="/api/prices", tags=["prices"])

MAX_PAGE_BYTES = 4 * 1024 * 1024
# The sources are other people's sites: many taps make one request.
PAUSE_SECONDS = 300

_lock = asyncio.Lock()
_last: tuple[float, list[SourceReport]] | None = None


async def with_prices(db: AsyncSession, rows: Iterable[Station]) -> list[StationResponse]:
    """The latest price of each source and kind for every station."""
    rows = list(rows)
    query = (
        select(StationPrice)
        .distinct(StationPrice.station_name, StationPrice.source, StationPrice.kind)
        .order_by(StationPrice.station_name, StationPrice.source, StationPrice.kind, StationPrice.date.desc())
    )
    if len(rows) == 1:
        query = query.where(StationPrice.station_name == rows[0].name)
    prices: dict[str, list[PriceResponse]] = {}
    for item in (await db.execute(query)).scalars():
        prices.setdefault(item.station_name, []).append(
            PriceResponse(
                source=item.source, kind=item.kind, price=item.price,
                date=item.date.strftime(DATE_FORMAT), checked_at=item.checked_at,
            )  # fmt: skip
        )
    return [
        StationResponse.model_validate(row).model_copy(update={"prices": prices.get(row.name, [])}) for row in rows
    ]


async def _page(client: httpx.AsyncClient, url: str) -> str:
    async with client.stream("GET", url) as response:
        response.raise_for_status()
        body = bytearray()
        async for chunk in response.aiter_bytes():
            body += chunk
            if len(body) > MAX_PAGE_BYTES:
                raise sources.SourceChanged("page too large")
        return body.decode("utf-8", "replace")


async def _read(client: httpx.AsyncClient, source: str, url: str, parse) -> tuple[str, Any, str | None]:
    try:
        return source, parse(await asyncio.wait_for(_page(client, url), timeout=20)), None
    except (httpx.HTTPError, TimeoutError) as error:
        log.warning("price source %s is unreachable: %r", source, error)
        return source, None, "unreachable"
    except Exception as error:  # Foreign data: whatever breaks, the other sources still work.
        log.warning("price source %s has changed: %r", source, error)
        return source, None, "changed"


async def collect() -> list[tuple[str, Any, str | None]]:
    headers = {"User-Agent": "israel-lpg-finder/1.0"}
    async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=15) as client:
        return await asyncio.gather(
            _read(client, "delek", sources.DELEK_URL, sources.parse_delek),
            _read(client, "community", sources.COMMUNITY_URL, sources.parse_community),
        )


async def _save_community(
    db: AsyncSession, items: list[sources.CommunityStation]
) -> tuple[int, list[tuple[str, str, float, date]]]:
    """Adds unknown stations, updates hours and gas, returns prices by station name."""
    existing = await station_rows(db)
    known = match_stations(existing, [item.station for item in items], same_spot=True)
    # A new station is worth adding only with a price.
    items = [item for i, item in enumerate(items) if i in known or item.prices]
    registry = load_registry()
    incoming = [enrich(item.station, registry) for item in items]
    matches = match_stations(existing, incoming, same_spot=True)
    added, updates = plan_merge(existing, incoming, same_spot=True)
    db.add_all(Station(**station) for station in added)
    await db.flush()
    for name, changes in updates.items():
        await db.execute(update(Station).where(Station.name == name).values(**changes))
    new_names = iter([station["name"] for station in added])
    prices = []
    for i, item in enumerate(items):
        name = existing[matches[i]]["name"] if i in matches else next(new_names)
        if item.details:
            await db.execute(update(Station).where(Station.name == name).values(**item.details))
        prices += [(name, kind, price, day) for kind, price, day in item.prices]
    return len(added), prices


async def _chain_prices(db: AsyncSession, chain: sources.ChainPrice) -> list[tuple[str, str, float, date]]:
    prices = []
    for station in await station_rows(db):
        # The register number proves the chain; other brands were typed in by people.
        if station["brand"] == chain.brand and station["station_number"]:
            price = chain.eilat if station["lat"] < sources.EILAT_LAT else chain.price
            if price:
                prices.append((station["name"], chain.kind, price, chain.date))
    return prices


async def _store(db: AsyncSession, source: str, prices: list[tuple[str, str, float, date]]) -> None:
    now = datetime.now(timezone.utc)
    for name, kind, price, day in prices:
        statement = insert(StationPrice).values(
            station_name=name, source=source, kind=kind, price=price, date=day, checked_at=now
        )
        await db.execute(
            statement.on_conflict_do_update(constraint="uq_station_price", set_={"price": price, "checked_at": now})
        )


async def save(db: AsyncSession, results: list[tuple[str, Any, str | None]]) -> list[SourceReport]:
    reports = []
    # New stations first, so that they get the price of their chain as well.
    for source, data, error in sorted(results, key=lambda result: result[0] != "community"):
        if error:
            reports.append(SourceReport(source=source, ok=False, error=error))
            continue
        added = 0
        if source == "community":
            added, prices = await _save_community(db, data)
        else:
            prices = await _chain_prices(db, data)
        await _store(db, source, prices)
        newest = max((day for _, kind, _, day in prices if kind != "estimate"), default=None)
        reports.append(
            SourceReport(
                source=source, ok=True, prices=len({name for name, *_ in prices}), stations_added=added,
                newest=newest.strftime(DATE_FORMAT) if newest else None,
            )  # fmt: skip
        )
    await db.commit()
    return reports


@router.post("/chain", response_model=SourceReport)
async def set_chain_price(entry: ChainPriceEntry, db: AsyncSession = Depends(get_db)):
    """A price that a person read on the site of a chain, for all its stations."""
    brand, kind = sources.TYPED_CHAINS[entry.source]
    prices = await _chain_prices(db, sources.ChainPrice(brand, kind, entry.price, entry.date, entry.eilat))
    await _store(db, entry.source, prices)
    await db.commit()
    return SourceReport(source=entry.source, ok=True, prices=len(prices), newest=entry.date.strftime(DATE_FORMAT))


@router.post("/refresh", response_model=list[SourceReport])
async def refresh(db: AsyncSession = Depends(get_db)):
    """Asks every source once. Runs only on request; there is no background job."""
    global _last
    if _lock.locked():
        raise HTTPException(status_code=409, detail="refresh_running")
    async with _lock:
        if _last and time.monotonic() - _last[0] < PAUSE_SECONDS:
            return _last[1]
        reports = await save(db, await collect())
        if all(report.ok for report in reports):
            _last = (time.monotonic(), reports)
        return reports

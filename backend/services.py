import json
from pathlib import Path
from typing import Any

from sqlalchemy import inspect, select, text, update
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncSession

from database import Base
from importer import enrich, load_registry, plan_merge
from models import ADDED_COLUMNS, Station
from schemas import ImportReport, StationCreate

STATIONS_FILE = Path(__file__).with_name("stations.json")


async def prepare_schema(conn: AsyncConnection) -> None:
    await conn.run_sync(Base.metadata.create_all)
    for column, sql_type in ADDED_COLUMNS.items():
        await conn.execute(text(f"ALTER TABLE stations ADD COLUMN IF NOT EXISTS {column} {sql_type}"))


def bundled_stations() -> list[dict[str, Any]]:
    rows = json.loads(STATIONS_FILE.read_text(encoding="utf-8"))
    return [StationCreate(**row).model_dump() for row in rows]


async def station_rows(db: AsyncSession) -> list[dict[str, Any]]:
    rows = (await db.execute(select(Station))).scalars().all()
    fields = [column.key for column in inspect(Station).columns]
    return [{field: getattr(row, field) for field in fields} for row in rows]


async def merge_stations(
    db: AsyncSession, incoming: list[dict[str, Any]], *, skipped: int = 0, dry_run: bool = False
) -> ImportReport:
    existing = await station_rows(db)
    registry = load_registry()
    added, updates = plan_merge(existing, [enrich(station, registry) for station in incoming])
    if not dry_run:
        db.add_all(Station(**station) for station in added)
        for name, changes in updates.items():
            await db.execute(update(Station).where(Station.name == name).values(**changes))
        await db.commit()
    return ImportReport(
        dry_run=dry_run,
        found=len(incoming),
        with_price=sum(bool(station.get("price_ils")) for station in incoming),
        added=[station["name"] for station in added],
        updated=list(updates),
        unchanged=len(incoming) - len(added) - len(updates),
        skipped=skipped,
    )

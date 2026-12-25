"""Loads `stations.json` into the database. Runs only by hand: `python seed.py`.

Existing stations with the same name are updated; nothing is dropped or deleted.
"""

import asyncio
import json
from pathlib import Path

from sqlalchemy.dialects.postgresql import insert

import models
from database import Base, engine

STATIONS_FILE = Path(__file__).with_name("stations.json")


async def seed() -> int:
    stations = json.loads(STATIONS_FILE.read_text(encoding="utf-8"))
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        for station in stations:
            statement = insert(models.Station).values(**station)
            changes = {key: value for key, value in station.items() if key != "name"}
            await conn.execute(statement.on_conflict_do_update(index_elements=["name"], set_=changes))
    await engine.dispose()
    return len(stations)


if __name__ == "__main__":
    print(f"Stations loaded: {asyncio.run(seed())}")

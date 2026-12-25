"""Loads `stations.json` into the database. Runs only by hand: `python seed.py`.

Same rules as the button in the app: nothing is deleted, newer prices and notes stay.
"""

import asyncio

from database import AsyncSessionLocal, engine
from services import bundled_stations, merge_stations, prepare_schema


async def seed() -> str:
    async with engine.begin() as conn:
        await prepare_schema(conn)
    async with AsyncSessionLocal() as db:
        report = await merge_stations(db, bundled_stations())
    await engine.dispose()
    return f"added {len(report.added)}, updated {len(report.updated)}, unchanged {report.unchanged}"


if __name__ == "__main__":
    print(f"Stations: {asyncio.run(seed())}")

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import schemas
from database import get_db
from importer import MAX_FILE_BYTES, ImportFileError, parse_file
from models import Station
from prices import with_prices
from services import bundled_stations, merge_stations

router = APIRouter(prefix="/api/stations", tags=["stations"])


async def find_station(name: str, db: AsyncSession) -> Station:
    station = await db.get(Station, name)
    if not station:
        raise HTTPException(status_code=404, detail="Station not found")
    return station


@router.get("", response_model=list[schemas.StationResponse])
async def get_stations(db: AsyncSession = Depends(get_db)):
    return await with_prices(db, (await db.execute(select(Station))).scalars().all())


@router.post("/import", response_model=schemas.ImportReport)
async def import_stations(
    request: Request, filename: str, dry_run: bool = True, db: AsyncSession = Depends(get_db)
):
    """Body: the raw file. `dry_run` (default) only reports what would change."""
    # This type makes a browser ask for permission first, so a foreign page cannot post here.
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(status_code=415, detail="octet_stream_required")
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > MAX_FILE_BYTES:
            raise HTTPException(status_code=413, detail="file_too_large")
    try:
        stations, skipped = parse_file(filename, bytes(data))
    except ImportFileError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return await merge_stations(db, stations, skipped=skipped, dry_run=dry_run)


@router.post("/load-bundled", response_model=schemas.ImportReport)
async def load_bundled(db: AsyncSession = Depends(get_db)):
    """Adds the station list shipped with the app. Newer prices and user notes stay."""
    return await merge_stations(db, bundled_stations())


@router.get("/{name:path}", response_model=schemas.StationResponse)
async def get_station(name: str, db: AsyncSession = Depends(get_db)):
    return (await with_prices(db, [await find_station(name, db)]))[0]


@router.post("", response_model=schemas.StationResponse, status_code=201)
async def create_station(station: schemas.StationCreate, db: AsyncSession = Depends(get_db)):
    row = Station(**station.model_dump())
    db.add(row)
    await commit_unique(db)
    return (await with_prices(db, [row]))[0]


@router.put("/{name:path}", response_model=schemas.StationResponse)
async def update_station(name: str, station: schemas.StationUpdate, db: AsyncSession = Depends(get_db)):
    row = await find_station(name, db)
    # Renaming is one UPDATE of the key: a failure cannot lose the station.
    for field, value in station.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    await commit_unique(db)
    return (await with_prices(db, [row]))[0]


@router.delete("/{name:path}")
async def delete_station(name: str, db: AsyncSession = Depends(get_db)):
    await db.delete(await find_station(name, db))
    await db.commit()
    return {"ok": True}


async def commit_unique(db: AsyncSession) -> None:
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Station already exists") from error

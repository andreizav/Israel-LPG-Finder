import os

from sqlalchemy import URL, make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

# Used only on a development machine; Servel passes DATABASE_URL to the deployed container.
LOCAL_DATABASE_URL = "postgresql://postgres:postgrespassword@localhost:5432/postgres"


def database_config(raw_url: str | None, schema: str | None) -> tuple[URL, dict]:
    """Turns a libpq-style URL into what SQLAlchemy + asyncpg accept.

    asyncpg does not know libpq's `options=-csearch_path=…` or Prisma's `schema=…`, so the query part
    is dropped and the schema goes to the server as a session setting.
    """
    url = make_url(raw_url or LOCAL_DATABASE_URL).set(drivername="postgresql+asyncpg", query={})
    connect_args = {"server_settings": {"search_path": schema}} if schema else {}
    return url, connect_args


DATABASE_URL, CONNECT_ARGS = database_config(os.getenv("DATABASE_URL"), os.getenv("SERVEL_DB_SCHEMA"))

engine = create_async_engine(DATABASE_URL, connect_args=CONNECT_ARGS, pool_pre_ping=True)
AsyncSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session

from datetime import date, date as day, datetime, timedelta
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]
Required = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
DATE_FORMAT = "%d.%m.%Y"


class StationFields(BaseModel):
    name: Required
    name_he: Optional[Text] = None
    city_he: Text = ""
    city_en: Text = ""
    address: Text = ""
    brand: Required
    price_ils: Optional[float] = Field(default=None, gt=0, le=30)
    last_updated: Optional[str] = None
    status: Optional[Text] = None
    on_highway: Optional[bool] = False
    source_refs: Optional[Text] = None
    # Israel with a margin.
    lat: float = Field(ge=29, le=34)
    lng: float = Field(ge=33.9, le=36.5)
    comment: Optional[Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]] = None
    phone: Optional[Text] = None
    station_number: Optional[int] = None
    location_verified: Optional[bool] = None

    @field_validator("last_updated")
    @classmethod
    def valid_date(cls, value: Optional[str]) -> Optional[str]:
        if not value:
            return None
        datetime.strptime(value, DATE_FORMAT)
        return value


class StationCreate(StationFields):
    pass


class StationUpdate(StationFields):
    pass


class PriceResponse(BaseModel):
    source: str
    kind: str
    price: float
    date: str
    checked_at: datetime


class StationResponse(BaseModel):
    """Stored rows are returned as they are, so one old row can never break the whole list."""

    model_config = ConfigDict(from_attributes=True)

    name: str
    name_he: Optional[str] = None
    city_he: Optional[str] = None
    city_en: Optional[str] = None
    address: Optional[str] = None
    brand: Optional[str] = None
    price_ils: Optional[float] = None
    last_updated: Optional[str] = None
    status: Optional[str] = None
    on_highway: Optional[bool] = None
    source_refs: Optional[str] = None
    lat: float
    lng: float
    comment: Optional[str] = None
    phone: Optional[str] = None
    station_number: Optional[int] = None
    location_verified: Optional[bool] = None
    hours_week: Optional[str] = None
    hours_friday: Optional[str] = None
    hours_saturday: Optional[str] = None
    gas_available: Optional[bool] = None
    gas_date: Optional[date] = None
    prices: list[PriceResponse] = []


class SourceReport(BaseModel):
    source: str
    ok: bool
    prices: int = 0
    stations_added: int = 0
    # Newest price date in the source, DD.MM.YYYY.
    newest: Optional[str] = None
    error: Optional[Literal["unreachable", "changed"]] = None


class ImportReport(BaseModel):
    dry_run: bool
    found: int
    with_price: int
    added: list[str]
    updated: list[str]
    unchanged: int
    skipped: int


class ChainPriceEntry(BaseModel):
    source: Literal["paz", "dor-alon"]
    price: float = Field(ge=1, le=15)
    eilat: Optional[float] = Field(default=None, ge=1, le=15)
    date: day

    @field_validator("date")
    @classmethod
    def not_in_the_future(cls, value: day) -> day:
        # One day of tolerance: the server may still be in yesterday.
        if value > day.today() + timedelta(days=1):
            raise ValueError("date is in the future")
        return value

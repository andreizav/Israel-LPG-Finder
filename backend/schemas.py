from datetime import datetime
from typing import Annotated, Optional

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


class ImportReport(BaseModel):
    dry_run: bool
    found: int
    with_price: int
    added: list[str]
    updated: list[str]
    unchanged: int
    skipped: int

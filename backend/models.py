from sqlalchemy import Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint

from database import Base


class Station(Base):
    __tablename__ = "stations"

    name = Column(String, primary_key=True, index=True)
    name_he = Column(String, nullable=True)
    city_he = Column(String, index=True)
    city_en = Column(String, index=True)
    address = Column(String)
    brand = Column(String, index=True)
    price_ils = Column(Float, nullable=True)
    last_updated = Column(String, nullable=True)
    status = Column(String, nullable=True)
    on_highway = Column(Boolean, default=False)
    source_refs = Column(String, nullable=True)
    lat = Column(Float)
    lng = Column(Float)
    comment = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    # Number in the Ministry of Energy register of fuel stations.
    station_number = Column(Integer, nullable=True)
    # False: the point on the map is approximate.
    location_verified = Column(Boolean, nullable=True)
    # Opening hours of the LPG pump, as text.
    hours_week = Column(String, nullable=True)
    hours_friday = Column(String, nullable=True)
    hours_saturday = Column(String, nullable=True)
    # The last word of drivers on whether there is gas, with its date.
    gas_available = Column(Boolean, nullable=True)
    gas_date = Column(Date, nullable=True)


class StationPrice(Base):
    """One price from one source on one day. Rows are kept, so they are also the price history."""

    __tablename__ = "station_prices"
    __table_args__ = (UniqueConstraint("station_name", "source", "kind", "date", name="uq_station_price"),)

    id = Column(Integer, primary_key=True)
    station_name = Column(
        String, ForeignKey("stations.name", onupdate="CASCADE", ondelete="CASCADE"), nullable=False, index=True
    )
    source = Column(String, nullable=False)
    # pump: seen at the station; list / max: price list of the chain; estimate: calculated by the source.
    kind = Column(String, nullable=False)
    price = Column(Float, nullable=False)
    date = Column(Date, nullable=False)
    checked_at = Column(DateTime(timezone=True), nullable=False)


# Columns added after the first release; `create_all` never alters an existing table.
ADDED_COLUMNS = {
    "name_he": "VARCHAR",
    "phone": "VARCHAR",
    "station_number": "INTEGER",
    "location_verified": "BOOLEAN",
    "hours_week": "VARCHAR",
    "hours_friday": "VARCHAR",
    "hours_saturday": "VARCHAR",
    "gas_available": "BOOLEAN",
    "gas_date": "DATE",
}

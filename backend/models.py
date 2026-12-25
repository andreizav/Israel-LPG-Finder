from sqlalchemy import Boolean, Column, Float, Integer, String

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


# Columns added after the first release; `create_all` never alters an existing table.
ADDED_COLUMNS = {
    "name_he": "VARCHAR",
    "phone": "VARCHAR",
    "station_number": "INTEGER",
    "location_verified": "BOOLEAN",
}

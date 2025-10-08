import os
from datetime import datetime, timedelta
from typing import Optional, List
from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship, Session
from geoalchemy2 import Geometry, functions as geofunc
import certifi

# -------------------- DB Setup --------------------
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:root@localhost:5432/airvision")
PG_SSLMODE = os.getenv("PGSSLMODE", "disable").lower()

connect_args = {}
if PG_SSLMODE in ("disable", "allow"):
    connect_args["sslmode"] = PG_SSLMODE
elif PG_SSLMODE == "verify-full":
    connect_args["sslmode"] = "verify-full"
    connect_args["sslrootcert"] = certifi.where()

engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# -------------------- Models --------------------
class Station(Base):
    __tablename__ = "stations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    external_id = Column(String, index=True, nullable=True)
    geom = Column(Geometry("POINT", srid=4326))
    readings = relationship("StationReading", back_populates="station")


class StationReading(Base):
    __tablename__ = "station_readings"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(Integer, ForeignKey("stations.id"))
    pm25 = Column(Float)
    timestamp = Column(DateTime, default=datetime.utcnow)
    station = relationship("Station", back_populates="readings")


# -------------------- DB Utilities --------------------
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_db_session() -> Session:
    return SessionLocal()


# -------------------- Helper Functions --------------------
def find_nearest_station(db: Session, lat: float, lon: float) -> Optional[dict]:
    """Return nearest station as dict with distance_km."""
    # Create a POINT with the correct SRID
    point = f'SRID=4326;POINT({lon} {lat})'

    station = (
        db.query(
            Station,
            (geofunc.ST_Distance(Station.geom, point)).label("distance")
        )
        .order_by("distance")
        .first()
    )
    if station:
        st, dist = station
        return {
            "id": st.id,
            "name": st.name,
            "distance_km": dist / 1000  # meters to km
        }
    return None


def get_current_reading(db: Session, station_id: int) -> Optional[dict]:
    """Get latest reading for a station."""
    reading = (
        db.query(StationReading)
        .filter(StationReading.station_id == station_id)
        .order_by(StationReading.timestamp.desc())
        .first()
    )
    if reading:
        return {
            "pm25": reading.pm25,
            "last_updated": reading.timestamp.isoformat()
        }
    return None


def get_24h_trend(db: Session, station_id: int) -> List[dict]:
    """Get readings from last 24 hours for a station."""
    since = datetime.utcnow() - timedelta(hours=24)
    readings = (
        db.query(StationReading)
        .filter(StationReading.station_id == station_id, StationReading.timestamp >= since)
        .order_by(StationReading.timestamp.asc())
        .all()
    )
    return [
        {"pm25": r.pm25, "timestamp": r.timestamp.isoformat()} for r in readings
    ]

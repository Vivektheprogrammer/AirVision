"""
Robust Data Fetcher for AirVision using Data.gov.in API.
Fetches real-time air quality data from CPCB ground stations (e.g., Bengaluru).
Supports PM2.5 (can be extended for other pollutants).
Syncs data into PostgreSQL database.
Includes SSL/TLS fix using certifi to avoid CA bundle errors.
"""

import os
import logging
import requests
import xml.etree.ElementTree as ET
from datetime import datetime
from dotenv import load_dotenv
from sqlalchemy.orm import Session
from database import get_db_session, Station, StationReading
import certifi

# -------------------------------------
# Fix TLS/SSL certificate issue
# -------------------------------------
os.environ["SSL_CERT_FILE"] = certifi.where()
os.environ["REQUESTS_CA_BUNDLE"] = certifi.where()

# -------------------------------------
# Environment & Logging Setup
# -------------------------------------
load_dotenv()
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger("data_fetcher")

# -------------------------------------
# API Config
# -------------------------------------
DATA_GOV_API_KEY = os.getenv("DATA_GOV_API_KEY")
BASE_URL = "https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69"  # Real-time AQI dataset
CITY_NAME = "Bengaluru"
LIMIT = 100  # max records per API call

logger.info(f"Using Data.gov.in API Key: {DATA_GOV_API_KEY}")

# -------------------------------------
# Helper Functions
# -------------------------------------
def safe_float(value):
    """Convert string to float, return None if not possible."""
    try:
        return float(value)
    except (TypeError, ValueError):
        return None

# -------------------------------------
# Fetching Functions
# -------------------------------------
def fetch_realtime_aqi(city: str = CITY_NAME) -> list[dict]:
    """Fetch latest AQI data for given city using Data.gov.in API (XML)."""
    try:
        params = {
            "api-key": DATA_GOV_API_KEY,
            "format": "xml",
            "filters[country]": "India",
            "filters[state]": "Karnataka",
            "filters[city]": city,
            "filters[pollutant_id]": "PM2.5",
            "limit": LIMIT
        }
        resp = requests.get(BASE_URL, params=params, timeout=15)
        resp.raise_for_status()

        root = ET.fromstring(resp.content)
        records = []
        skipped = 0

        for item in root.findall(".//records/item"):
            station_name = item.find("station").text
            avg = safe_float(item.find("avg_value").text)
            min_val = safe_float(item.find("min_value").text)
            max_val = safe_float(item.find("max_value").text)
            lat = safe_float(item.find("latitude").text)
            lon = safe_float(item.find("longitude").text)
            last_update = item.find("last_update").text

            # Skip invalid or missing numeric data
            if avg is None or lat is None or lon is None:
                skipped += 1
                continue

            records.append({
                "station": station_name,
                "avg_value": avg,
                "min_value": min_val,
                "max_value": max_val,
                "last_update": last_update,
                "latitude": lat,
                "longitude": lon
            })

        logger.info(
            f"Fetched {len(records)} valid records (skipped {skipped}) from Data.gov.in for {city}"
        )
        return records

    except requests.RequestException as e:
        logger.error(f"Error fetching data from Data.gov.in: {e}")
        return []
    except ET.ParseError as e:
        logger.error(f"Error parsing XML structure: {e}")
        return []
    except Exception as e:
        logger.error(f"Unexpected error parsing XML response: {e}")
        return []

# -------------------------------------
# Database Sync Functions
# -------------------------------------
def get_or_create_station(session: Session, station_name: str, lat: float, lon: float) -> Station:
    """Ensure station exists in DB, create if missing."""
    station = session.query(Station).filter_by(name=station_name).first()
    if not station:
        station = Station(
            name=station_name,
            external_id=f"CPCB-{station_name[:8]}",
            geom=f"POINT({lon} {lat})"
        )
        session.add(station)
        session.commit()
        logger.info(f"Created new station: {station_name}")
    return station

def sync_realtime_reading(session: Session):
    """Fetch and store latest CPCB AQI readings for Bengaluru stations."""
    data = fetch_realtime_aqi(CITY_NAME)
    if not data:
        logger.warning("No AQI data found for Bengaluru.")
        return

    success_count = 0
    fail_count = 0

    for record in data:
        try:
            station_name = record["station"]
            lat = record["latitude"]
            lon = record["longitude"]
            timestamp_str = record["last_update"]
            timestamp = datetime.strptime(timestamp_str, "%d-%m-%Y %H:%M:%S")

            station = get_or_create_station(session, station_name, lat, lon)
            
            # Create reading object
            reading = StationReading(
                station_id=station.id,
                pm25=record["avg_value"],  # Only PM2.5
                timestamp=timestamp
            )

            session.add(reading)
            success_count += 1

        except Exception as e:
            fail_count += 1
            logger.warning(f"Error processing record {record.get('station', '?')}: {e}")

    # Commit all readings at once
    session.commit()
    logger.info(f"✅ Synced {success_count} readings (failed {fail_count}) for Bengaluru stations.")

# -------------------------------------
# Entry Point
# -------------------------------------
if __name__ == "__main__":
    session = get_db_session()
    try:
        sync_realtime_reading(session)
    except Exception as e:
        session.rollback()
        logger.error(f"Error during sync: {e}")
    finally:
        session.close()

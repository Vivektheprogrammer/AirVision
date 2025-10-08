from fastapi import FastAPI, Depends, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import Dict, Any
import logging
from dateutil import parser

from database import get_db, find_nearest_station, get_current_reading, get_24h_trend
from gee_utils import get_satellite_data

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("airvision")

app = FastAPI(title="AirVision API", description="API for hyperlocal air quality information")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------
# Timestamp utilities
# -------------------------------
def clean_timestamp(ts: str) -> str:
    """Remove conflicting timezone suffix if present (e.g., '+05:30Z')."""
    if not ts:
        return None
    ts = ts.strip()
    # Remove 'Z' only if already has offset
    if '+' in ts and ts.endswith('Z'):
        ts = ts[:-1]
    return ts

def format_timestamp(ts: str) -> str:
    """Parse timestamp to standard ISO format (UTC or local)"""
    if not ts:
        return None
    try:
        ts = clean_timestamp(ts)
        dt = parser.isoparse(ts)
        return dt.isoformat()  # no trailing Z
    except Exception as e:
        logger.warning(f"Invalid timestamp {ts}: {e}")
        return None


# -------------------------------
# Root endpoint
# -------------------------------
@app.get("/")
def read_root():
    return {"message": "Welcome to AirVision API"}


# -------------------------------
# Main endpoint
# -------------------------------
@app.get("/point")
async def get_point_data(
    lat: float = Query(...),
    lon: float = Query(...),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    if lat < -90 or lat > 90 or lon < -180 or lon > 180:
        raise HTTPException(status_code=400, detail="Invalid coordinates")

    response = {
        "request_location": {"lat": lat, "lon": lon},
        "status": "SUCCESS",
        "data_source": "NONE",
        "station_data": None,
        "satellite_data": None
    }

    # -------------------------
    # Ground station data
    # -------------------------
    try:
        station = find_nearest_station(db, lat, lon)
        if station:
            station_id = station["id"]
            current_reading = get_current_reading(db, station_id)
            trend_24h = get_24h_trend(db, station_id)

            if current_reading:
                current_reading["last_updated"] = format_timestamp(current_reading.get("last_updated"))

            # Clean trend timestamps
            if trend_24h:
                for t in trend_24h:
                    t["timestamp"] = format_timestamp(t.get("timestamp"))

            response["station_data"] = {
                "id": station_id,
                "name": station["name"],
                "distance_km": round(station["distance_km"], 2),
                "current_reading": current_reading,
                "trend_24h": trend_24h
            }
    except Exception as e:
        logger.warning(f"Error fetching ground station data: {str(e)}")

    # -------------------------
    # Satellite data
    # -------------------------
    try:
        satellite_data = get_satellite_data(lat, lon)
        if satellite_data:
            if "value" not in satellite_data:
                satellite_data["cloudy"] = True
                satellite_data["note"] = "Previous data used"
            else:
                satellite_data["cloudy"] = False
                satellite_data["note"] = "Current data"

            satellite_data["timestamp"] = format_timestamp(satellite_data.get("timestamp"))
            response["satellite_data"] = satellite_data
    except Exception as e:
        logger.warning(f"Error fetching satellite data: {str(e)}")

    # -------------------------
    # Determine data source
    # -------------------------
    station_present = response["station_data"] is not None
    satellite_present = (
        response["satellite_data"] is not None
        and not response["satellite_data"].get("cloudy", True)
    )

    if station_present and satellite_present:
        response["data_source"] = "FUSED"
    elif satellite_present:
        response["data_source"] = "SATELLITE_ONLY"
    elif station_present:
        response["data_source"] = "GROUND_ONLY"
    else:
        response["data_source"] = "NONE"
        response["status"] = "INSUFFICIENT_DATA"

    return response


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

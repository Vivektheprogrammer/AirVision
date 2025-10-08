import ee
import os
import datetime
from typing import Optional, Dict, Any
import logging
from dotenv import load_dotenv
import certifi

load_dotenv()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("gee_utils")

# Load service account credentials from .env
SERVICE_ACCOUNT_EMAIL = os.getenv("GEE_SERVICE_ACCOUNT")
KEY_FILE_PATH = os.getenv("GEE_PRIVATE_KEY_FILE")


def initialize_gee() -> bool:
    """
    Initialize Google Earth Engine (GEE) using service account credentials.
    Also ensures correct SSL certificates are used to avoid CA bundle errors.
    """
    try:
        # --- FIX: Force Python to use certifi's verified CA bundle ---
        os.environ["SSL_CERT_FILE"] = certifi.where()
        os.environ["REQUESTS_CA_BUNDLE"] = certifi.where()

        if not ee.data._initialized:
            if not SERVICE_ACCOUNT_EMAIL or not KEY_FILE_PATH:
                logger.error(" GEE service account or key file not set.")
                return False

            credentials = ee.ServiceAccountCredentials(SERVICE_ACCOUNT_EMAIL, KEY_FILE_PATH)
            ee.Initialize(credentials)
            logger.info("GEE initialized successfully.")
        return True

    except Exception as e:
        logger.error(f"GEE initialization failed: {e}")
        return False


def get_satellite_data(lat: float, lon: float) -> Optional[Dict[str, Any]]:
    try:
        if not initialize_gee():
            logger.warning("⚠️ GEE not initialized. Skipping satellite data.")
            return None

        point = ee.Geometry.Point([lon, lat])
        now = datetime.datetime.utcnow()
        week_ago = now - datetime.timedelta(days=1)

        # Filter & select NO2 band
        s5p = (
            ee.ImageCollection("COPERNICUS/S5P/NRTI/L3_NO2")
            .filterDate(week_ago, now)
            .select("NO2_column_number_density")
        )

        # Compute mean directly on GEE server
        mean_image = s5p.mean()

        # Fetch single value from mean image
        result = mean_image.reduceRegion(
            reducer=ee.Reducer.mean(),
            geometry=point,
            scale=1000
        ).get("NO2_column_number_density").getInfo()

        if result is None:
            logger.warning(f"No valid NO2 data for ({lat},{lon})")
            return {"product": "Sentinel-5P NO2", "cloudy": True}

        return {
            "product": "Sentinel-5P NO2",
            "value": result,
            "units": "mol/m^2",
            "timestamp": now.isoformat(),
            "cloudy": False
        }

    except Exception as e:
        logger.error(f"Error querying satellite data: {e}")
        return {"product": "Sentinel-5P NO2", "cloudy": True}

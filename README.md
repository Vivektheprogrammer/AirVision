# AirVision: Air Quality Forecasting and Environmental Mapping

AirVision is a web application that allows users to click anywhere on a map and receive hyperlocal air quality information derived from both ground stations and satellite data.

> Status: This project is currently under active development. Features, APIs, and functionalities are still evolving and may undergo significant changes.

## Project Structure

```
AirVision/
├── backend/
│   ├── database.py        # Database connection and PostGIS queries
│   ├── data_fetcher.py    # Data.gov.in CPCB AQI integration for real data (PM2.5)
│   ├── gee_utils.py       # Google Earth Engine integration
│   ├── main.py            # FastAPI application and endpoints
│   ├── scheduler.py       # Periodic data update scheduler
│   └── requirements.txt   # Backend dependencies
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── MapContainer.js       # Main map component
    │   │   ├── MapContainer.css
    │   │   ├── MapPopup.js           # Desktop popup component
    │   │   ├── MapPopup.css
    │   │   ├── MobileBottomSheet.js  # Mobile bottom sheet component
    │   │   └── MobileBottomSheet.css
    │   ├── App.js
    │   ├── App.css
    │   ├── index.js
    │   └── index.css
    └── package.json       # Frontend dependencies
```

## Prerequisites

- Python 3.8+
- Node.js 14+
- PostgreSQL with PostGIS extension
- Google Earth Engine account and authentication

## Backend Setup

1. Create a PostgreSQL database with PostGIS extension:

```sql
CREATE DATABASE airvision;
\c airvision
CREATE EXTENSION postgis;

-- Create tables
CREATE TABLE stations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    external_id VARCHAR(255),
    geom GEOMETRY(POINT, 4326) NOT NULL
);

CREATE TABLE station_readings (
    id SERIAL PRIMARY KEY,
    station_id INTEGER REFERENCES stations(id),
    pm25 FLOAT NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create spatial index
CREATE INDEX stations_geom_idx ON stations USING GIST(geom);
```

2. Install backend dependencies:

```bash
cd backend
pip install -r requirements.txt
```

3. Set up Google Earth Engine authentication:
   - Visit https://earthengine.google.com/ to sign up
   - Install the Earth Engine Python API: `pip install earthengine-api`
   - Authenticate with `earthengine authenticate`

4. Configure environment variables:
   - Create `backend/.env` with:
```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/airvision
DATA_GOV_API_KEY=your-data-gov-in-api-key
```
   - Optional for production: `GEE_SERVICE_ACCOUNT`, `GEE_PRIVATE_KEY_FILE`

5. Start the data scheduler (optional, for real data):
```bash
cd backend
python scheduler.py
```

6. Start the FastAPI server:
```bash
cd backend
uvicorn main:app --reload
```

The API will be available at http://localhost:8000

## Frontend Setup

1. Install frontend dependencies:

```bash
cd frontend
npm install
```

2. Start the development server:

```bash
npm start
```

The application will be available at http://localhost:3000

## Future Development

Planned enhancements for upcoming iterations:

- Backend & APIs:
  - Expand pollutants beyond PM2.5 (PM10, NO2, O3) in `data_fetcher.py`
  - Historical ingestion and backfill jobs; pagination and retries for Data.gov.in
  - Geo-fused endpoint returning nearest station plus satellite-derived proxies
  - Auth (API keys/OAuth) and rate limiting; request validation and OpenAPI docs

- Data & ML:
  - AQI forecasting (24–72h) using XGBoost/LSTM; feature store with weather (ERA5)
  - Satellite proxies: Sentinel‑5P NO2, MODIS AOD; bias correction vs ground truth
  - Model evaluation dashboards and explainability (SHAP) for feature attribution

- Geospatial Analytics:
  - Automated feature extraction pipelines (U‑Net/DeepLab): glacial lakes, roads, drainage
  - Vectorization, topology cleaning, and temporal change detection layers
  - PostGIS functions for spatial joins, proximity, and time‑series queries

- Frontend:
  - Layer controls for AQI heatmaps, forecast animations, and extracted features
  - Mobile UX improvements, offline hints, accessibility pass
  - Charts (24h/7d trends), health advisories by AQI category, notifications



## API Endpoint

### GET /point

Query Parameters:
- `lat` (float): Latitude of the query point
- `lon` (float): Longitude of the query point

Response:
```json
{
  "request_location": {
    "lat": 12.9716,
    "lon": 77.5946
  },
  "status": "SUCCESS",
  "data_source": "FUSED",
  "station_data": {
    "id": 101,
    "name": "Central Silk Board",
    "distance_km": 2.5,
    "current_reading": {
      "pm25": 115.4,
      "last_updated": "2025-10-06T12:40:00Z"
    },
    "trend_24h": [
      {"hour": "2025-10-05T13:00:00Z", "pm25": 85.1},
      {"hour": "2025-10-05T14:00:00Z", "pm25": 88.7}
      // ... 22 more points
    ]
  },
  "satellite_data": {
    "product": "Sentinel-5P NO2",
    "value": 0.00018,
    "units": "mol/m^2",
    "timestamp": "2025-10-06T08:00:00Z"
  }
}
```

## Feature Overview

1. **Pin-to-Query**: Click anywhere on the map to get air quality information
2. **Data Fusion**: Combines ground station data with satellite measurements
3. **Responsive Design**: Adapts to both desktop and mobile views
4. **Real-time Feedback**: Visual loading indicators and timeout handling
5. **Error Handling**: Graceful handling of insufficient data and network errors

## Environment Variables

Backend:
- `DATABASE_URL`: PostgreSQL connection string (default: "postgresql://postgres:postgres@localhost:5432/airvision")
- `DATA_GOV_API_KEY`: API key for `api.data.gov.in` CPCB AQI dataset
- `GEE_SERVICE_ACCOUNT`: Google Earth Engine service account (for production)
- `GEE_PRIVATE_KEY_FILE`: Path to GEE private key file (for production)

Frontend:
- Uses proxy configuration in package.json to connect to the backend API
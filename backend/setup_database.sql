-- AirVision Database Setup Script

-- Create database
CREATE DATABASE airvision;

-- Connect to the database
\c airvision

-- Enable PostGIS extension
CREATE EXTENSION postgis;

-- Create stations table
CREATE TABLE stations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    external_id VARCHAR(255),
    geom GEOMETRY(POINT, 4326) NOT NULL
);

-- Create station_readings table
CREATE TABLE station_readings (
    id SERIAL PRIMARY KEY,
    station_id INTEGER REFERENCES stations(id),
    pm25 FLOAT NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create spatial index for faster geospatial queries
CREATE INDEX stations_geom_idx ON stations USING GIST(geom);

-- Insert sample station data (optional)
INSERT INTO stations (name, external_id, geom) 
VALUES ('Central Silk Board', 'IN-12345', ST_SetSRID(ST_MakePoint(77.5946, 12.9716), 4326));

-- Insert sample readings (optional)
INSERT INTO station_readings (station_id, pm25, timestamp)
VALUES 
  (1, 115.4, NOW()),
  (1, 85.1, NOW() - INTERVAL '1 hour'),
  (1, 88.7, NOW() - INTERVAL '2 hours');
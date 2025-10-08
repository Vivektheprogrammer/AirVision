import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import axios from 'axios';
import MapPopup from './MapPopup';
import './MapContainer.css';

const MapContainer = () => {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const [mapState, setMapState] = useState('idle');
  const [clickedPoint, setClickedPoint] = useState(null);
  const [airQualityData, setAirQualityData] = useState(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [timeoutMessage, setTimeoutMessage] = useState(false);
  const timeoutRef = useRef(null);

  // -------------------------
  // Initialize map
  // -------------------------
  useEffect(() => {
    if (map.current) return;

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [
          {
            id: 'osm-tiles',
            type: 'raster',
            source: 'osm',
            minzoom: 0,
            maxzoom: 19,
          },
        ],
      },
      center: [77.5946, 12.9716],
      zoom: 10,
    });

    map.current.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.current.on('click', handleMapClick);

    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // -------------------------
  // Handle map click
  // -------------------------
  const handleMapClick = (e) => {
    const { lng, lat } = e.lngLat;

    clearMapMarkers();
    setClickedPoint({ lng, lat });
    setMapState('loading');
    setTimeoutMessage(false);

    const loadingEl = document.createElement('div');
    loadingEl.className = 'loading-marker';
    new maplibregl.Marker({ element: loadingEl, anchor: 'center' })
      .setLngLat([lng, lat])
      .addTo(map.current);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setTimeoutMessage(true), 3000);

    fetchAirQualityData(lat, lng);
  };

  // -------------------------
  // Clear markers/popups
  // -------------------------
  const clearMapMarkers = () => {
    const markers = document.getElementsByClassName('maplibregl-marker');
    while (markers[0]) markers[0].parentNode.removeChild(markers[0]);

    const popups = document.getElementsByClassName('maplibregl-popup');
    while (popups[0]) popups[0].parentNode.removeChild(popups[0]);
  };

  // -------------------------
  // Fetch air quality data
  // -------------------------
  const fetchAirQualityData = async (lat, lng) => {
    try {
      const response = await axios.get(`/point?lat=${lat}&lon=${lng}`);
      setAirQualityData(response.data);
      setMapState('success');

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }

      // Add result marker
      const markerEl = document.createElement('div');
      markerEl.className = 'result-marker';
      new maplibregl.Marker({ element: markerEl, anchor: 'center' })
        .setLngLat([lng, lat])
        .addTo(map.current);
    } catch (error) {
      console.error('Error fetching air quality data:', error);
      setMapState('error');
      setAirQualityData({
        status: 'ERROR',
        error: error.response?.data?.detail || 'Could not connect to the server.',
      });
    }
  };

  return (
    <div className="map-container">
      <div ref={mapContainer} className="map" />

      {timeoutMessage && mapState === 'loading' && (
        <div className="timeout-message">
          Results may be slightly stale as we fetch the latest satellite data...
        </div>
      )}

      {clickedPoint && airQualityData && mapState !== 'loading' && (
        <MapPopup
          point={clickedPoint}
          data={airQualityData}
          map={map.current}
          isMobile={isMobile}
        />
      )}
    </div>
  );
};

export default MapContainer;

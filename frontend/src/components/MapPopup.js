import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import './MapPopup.css';

const MapPopup = ({ point, data, map }) => {
  const popupRef = useRef(null);

  // -------------------------
  // Helper Functions
  // -------------------------
  const truncateMicroseconds = (ts) => ts?.replace(/\.(\d{3})\d+/, '.$1');

  const formatFullDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(truncateMicroseconds(dateString));
      if (isNaN(date)) return 'N/A';
      return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    } catch {
      return 'N/A';
    }
  };

  const formatShortTime = (dateString) => {
    if (!dateString) return formatCurrentTime(-3);
    try {
      const date = new Date(truncateMicroseconds(dateString));
      if (isNaN(date)) return formatCurrentTime(-2);
      return date.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return formatCurrentTime(-1);
    }
  };

  const formatCurrentTime = (hourOffset) => {
    const date = new Date();
    date.setHours(date.getHours() + hourOffset);
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const formatDataSource = (source) => {
    switch (source) {
      case 'FUSED': return 'Ground Station + Satellite';
      case 'SATELLITE_ONLY': return 'Satellite Only';
      case 'GROUND_ONLY': return 'Ground Station Only';
      default: return 'Unknown';
    }
  };

  const getPM25Class = (value) => {
    if (isNaN(value)) return 'na';
    if (value <= 12) return 'good';
    if (value <= 35.4) return 'moderate';
    if (value <= 55.4) return 'unhealthy-sensitive';
    if (value <= 150.4) return 'unhealthy';
    if (value <= 250.4) return 'very-unhealthy';
    return 'hazardous';
  };

  const getPM25CategoryText = (value) => {
    if (value <= 12) return 'Good (Air quality is satisfactory)';
    if (value <= 35.4) return 'Moderate (Acceptable; some pollutants may affect sensitive individuals)';
    if (value <= 55.4) return 'Unhealthy for Sensitive Groups (Respiratory effects possible)';
    if (value <= 150.4) return 'Unhealthy (Sensitive groups may experience health effects)';
    if (value <= 250.4) return 'Very Unhealthy (Health alert; everyone may be affected)';
    return 'Hazardous (Serious health effects likely)';
  };

  const getPM25Advice = (value) => {
    if (value <= 35.4) return 'Air quality is generally safe for outdoor activities.';
    if (value <= 150.4) return 'Limit prolonged outdoor exertion, especially for sensitive individuals.';
    return 'Avoid outdoor activities; take precautions like masks and air purifiers.';
  };

  const formatSatelliteValue = (value) => {
    if (isNaN(value)) return 'N/A';
    return (value * 1e6).toFixed(2) + ' µmol/m²';
  };

  const createDynamicSummary = (pm25, satValue) => {
    const pm25Text = getPM25CategoryText(pm25);
    const pm25Advice = getPM25Advice(pm25);
    const pm25Class = getPM25Class(pm25);

    return `<div class="popup-section summary-section">
      <h4 class="summary-title">Air Quality Summary</h4>
      <p class="summary-intro">Current air quality assessment based on ground and satellite measurements:</p>
      <div class="pm25-summary">
        <div class="summary-icon pm25-icon">PM2.5</div>
        <div class="summary-content">
          <div class="summary-header">
            <span class="value-label">Level:</span> 
            <span class="value-number ${pm25Class}">${pm25.toFixed(1)} µg/m³</span>
          </div>
          <p class="summary-classification"><strong>${pm25Text}</strong></p>
          <p class="summary-advice">${pm25Advice}</p>
          <div class="info-tooltip">
            <span class="info-icon">ℹ️</span>
            <span class="tooltip-text">PM2.5 refers to fine particulate matter smaller than 2.5 micrometers that can penetrate deep into the lungs and bloodstream.</span>
          </div>
        </div>
      </div>
      <div class="health-impact-meter">
        <div class="meter-label">Health Impact</div>
        <div class="meter-bar">
          <div class="meter-fill ${pm25Class}" style="width: ${Math.min(100, (pm25/250)*100)}%;"></div>
        </div>
        <div class="meter-scale">
          <span>Low</span><span>Moderate</span><span>High</span>
        </div>
      </div>
      <div class="satellite-summary">
        <div class="summary-icon satellite-icon">NO₂</div>
        <div class="summary-content">
          <div class="summary-header">
            <span class="value-label">Concentration:</span> 
            <span class="value-number satellite-value">${formatSatelliteValue(satValue)}</span>
          </div>
          <p class="summary-note">Indicating regional pollution levels</p>
          <p class="satellite-explanation">Nitrogen dioxide (NO₂) is primarily produced by vehicle emissions and industrial activities. High levels can cause respiratory issues and contribute to smog formation.</p>
          <div class="info-tooltip">
            <span class="info-icon">ℹ️</span>
            <span class="tooltip-text">Satellite measurements provide broader regional context compared to ground station data.</span>
          </div>
        </div>
      </div>
      <div class="action-recommendations">
        <h5>Recommended Actions</h5>
        <ul class="action-list">
          <li>Stay updated on air quality forecasts</li>
          <li>${pm25 > 100 ? 'Consider using air purifiers indoors' : 'Ventilate indoor spaces when possible'}</li>
          <li>${pm25 > 150 ? 'Wear masks when outdoors for extended periods' : 'Reduce strenuous outdoor activities during peak pollution hours'}</li>
        </ul>
      </div>
    </div>`;
  };

  const computeDistanceKm = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return NaN;
    const toRad = (v) => (v * Math.PI) / 180;
    const R = 6371; // km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  // -------------------------
  // Generate Popup HTML
  // -------------------------
  const createPopupContent = (data) => {
    if (!data) return '';

    if (data.status === 'ERROR') return `<div class="popup-error"><h3>Error</h3><p>${data.error}</p></div>`;
    if (data.status === 'INSUFFICIENT_DATA') return `<div class="popup-insufficient"><h3>Insufficient Data</h3><p>No nearby stations and satellite view may be obscured.</p></div>`;

    let stationHtml = '';
    let pm25 = NaN;

    if (data.station_data) {
      const current = data.station_data.current_reading || {};
      const fallback = data.station_data.previous_reading || {};
      pm25 = Number(current.pm25 ?? fallback.pm25 ?? NaN);
      const lastUpdated = current.last_updated ?? fallback.last_updated ?? null;
      const usingFallback = !current.pm25 && fallback.pm25;

      let distanceKm = data.station_data.distance_km;
      // Compute distance if missing
      if (distanceKm === undefined || distanceKm === null || isNaN(distanceKm)) {
        distanceKm = computeDistanceKm(point.lat, point.lng, data.station_data.lat, data.station_data.lng);
      }
      const distanceDisplay = isNaN(distanceKm) ? 'N/A' : distanceKm < 0.1 ? '<0.1' : distanceKm.toFixed(1);

      const trendHtml = data.station_data.trend_24h?.length
        ? `<div class="trend-24h">
             <h5>24h Trend (Hourly Avg PM2.5)</h5>
             <ul>
               ${data.station_data.trend_24h
                 .map((t) => `<li>${formatShortTime(t.timestamp)}: ${t.pm25 ?? 'N/A'} µg/m³</li>`)
                 .join('')}
             </ul>
           </div>`
        : '<p class="no-trend">No trend data available</p>';

      stationHtml = `<div class="popup-section">
                       <h4>Ground Station Data</h4>
                       <p class="station-name">${data.station_data.name}</p>
                       <p class="station-distance">${distanceDisplay} km away</p>
                       <div class="reading">
                         <span class="reading-label">PM2.5:</span>
                         <span class="reading-value ${getPM25Class(pm25)}">
                           ${isNaN(pm25) ? 'N/A' : pm25.toFixed(1)} µg/m³
                         </span>
                       </div>
                       <p class="updated">
                         Updated: ${formatFullDate(lastUpdated)}
                         ${usingFallback ? '<em>(previous data)</em>' : ''}
                       </p>
                       ${trendHtml}
                     </div>`;
    }

    // Satellite data
    let satelliteHtml = '';
    let satValue = NaN;
    if (data.satellite_data) {
      const sat = data.satellite_data;
      satValue = Number(sat.value ?? NaN);
      if (sat.cloudy) {
        satelliteHtml = `<div class="popup-section"><h4>Satellite Data</h4><p>Sentinel-5P NO₂ data not available (possibly cloudy).</p></div>`;
      } else {
        const ageHours = sat.timestamp
          ? (Date.now() - new Date(truncateMicroseconds(sat.timestamp))) / (1000 * 60 * 60)
          : Infinity;
        const stale = ageHours > 6;
        satelliteHtml = `<div class="popup-section">
                           <h4>Satellite Data</h4>
                           <p class="satellite-product">${sat.product}</p>
                           <div class="reading">
                             <span class="reading-label">Value:</span>
                             <span class="reading-value">${formatSatelliteValue(satValue)}</span>
                           </div>
                           <p class="updated">Captured: ${formatFullDate(sat.timestamp)} ${stale ? '<em>(previous data)</em>' : ''}</p>
                         </div>`;
      }
    }

    const dynamicSummary = !isNaN(pm25) ? createDynamicSummary(pm25, satValue) : '';

    return `<div class="popup-content scrollable">
              <h3>Air Quality Information</h3>
              <p class="data-source">Source: ${formatDataSource(data.data_source)}</p>
              ${stationHtml}
              ${satelliteHtml}
              ${dynamicSummary}
            </div>`;
  };

  // -------------------------
  // Main useEffect
  // -------------------------
  useEffect(() => {
    if (!map || !point || !data) return;

    const popupContent = document.createElement('div');
    popupContent.className = 'custom-popup';
    popupContent.innerHTML = createPopupContent(data);

    popupRef.current = new maplibregl.Popup({ closeButton: true, closeOnClick: false, maxWidth: '320px', anchor: 'top' })
      .setLngLat([point.lng, point.lat])
      .setDOMContent(popupContent)
      .addTo(map);

    return () => {
      if (popupRef.current) popupRef.current.remove();
    };
  }, [map, point, data]);

  return null; // Popup is rendered via maplibre-gl
};

export default MapPopup;

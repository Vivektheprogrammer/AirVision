import React from 'react';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import './MobileBottomSheet.css';

// Safe wrapper for motion.div to prevent useContext errors
const SafeMotionDiv = ({ children, ...props }) => <motion.div {...props}>{children}</motion.div>;

export default function MobileBottomSheet({ data }) {
  if (!data) return null;

  const {
    station_name,
    pollutant_value,
    pollutant_unit,
    category,
    satellite_data,
    pollutant_type
  } = data;

  const formatValue = (val) => {
    if (val == null || isNaN(val)) return 'N/A';
    if (val < 0.0001) return '< 0.0001 mol/m²';
    if (val < 1e-3) return `${(val * 1e6).toFixed(2)} µmol/m²`;
    if (val < 1) return `${(val * 1e3).toFixed(2)} mmol/m²`;
    return `${val.toFixed(2)} mol/m²`;
  };

  const airQualityMessage = () => {
    if (!category) return 'Air quality information not available.';
    switch (category.toLowerCase()) {
      case 'good': return 'Air quality is excellent. Safe for all outdoor activities.';
      case 'moderate': return 'Air quality is generally safe for outdoor activities.';
      case 'unhealthy for sensitive groups': return 'Some pollutants may affect sensitive individuals. Limit long outdoor exposure.';
      case 'unhealthy': return 'Air quality is poor. People with respiratory issues should reduce outdoor exertion.';
      case 'very unhealthy': return 'High pollution levels. Avoid outdoor activities if possible.';
      default: return 'Air quality data suggests localized pollution. Exercise caution if outdoors.';
    }
  };

  return (
    <SafeMotionDiv
      className="bottom-sheet"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', stiffness: 100 }}
    >
      <div className="sheet-header">
        <div className="drag-handle" aria-hidden="true"></div>
        <h3>{station_name || 'Station Info'}</h3>
      </div>

      <div className="sheet-content">
        {/* Ground Station Reading Section */}
        <div className="data-block">
          <h4>Level:</h4>
          <p className="data-value">{pollutant_value ? `${pollutant_value} ${pollutant_unit || 'µg/m³'}` : 'N/A'}</p>
          <p className="data-category">{category || 'Moderate (some pollutants may affect sensitive individuals)'}</p>
          <p className="data-message">{airQualityMessage()}</p>

          <div className="info-section">
            <Info size={18} className="info-icon" />
            <div>
              <strong>Health Impact</strong>
              <ul>
                <li>Low</li>
                <li>Moderate</li>
                <li>High</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Satellite Section */}
        {satellite_data && (
          <div className="data-block">
            <h4>{pollutant_type || 'NO₂'}</h4>
            <p className="data-value">Concentration: {formatValue(satellite_data.value)}</p>
            <p className="data-category">Indicating regional pollution levels</p>
            <p className="data-message">{pollutant_type || 'Nitrogen dioxide (NO₂)'} is primarily from vehicles and industry. High levels can cause respiratory issues and smog.</p>

            <div className="info-section">
              <Info size={18} className="info-icon" />
              <div>
                <strong>Recommended Actions</strong>
                <ul>
                  <li>Stay updated on air quality forecasts</li>
                  <li>Ventilate indoor spaces when possible</li>
                  <li>Reduce strenuous outdoor activities during peak pollution hours</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </SafeMotionDiv>
  );
}

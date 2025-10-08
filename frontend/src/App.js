import React, { useState } from 'react';
import MapContainer from './components/MapContainer';
import MobileBottomSheet from './components/MobileBottomSheet';
import './App.css';

function App() {
  const [selectedData, setSelectedData] = useState(null);

  return (
    <div className="App">
      <MapContainer onSelectStation={setSelectedData} />
      {selectedData && <MobileBottomSheet data={selectedData} />}
    </div>
  );
}

export default App;

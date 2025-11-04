import { useState, useCallback, useEffect } from 'react';
import './App.css';
import Map from './components/Map';
import WMSServerInput from './components/WMSServerInput';
import LayerSelector from './components/LayerSelector';
import ExportButton from './components/ExportButton';
import KMLPreview from './components/KMLPreview';
import ImageSizeControls from './components/ImageSizeControls';
import BBoxInput from './components/BBoxInput';
import VerifyKMZButton from './components/VerifyKMZButton';
import TimeSelector from './components/TimeSelector';

function App() {
  const [wmsUrl, setWmsUrl] = useState('https://wms.gebco.net/mapserv');
  const [layers, setLayers] = useState([]);
  const [selectedLayers, setSelectedLayers] = useState([]);
  const [bbox, setBbox] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [mapRef, setMapRef] = useState(null);
  const [imageSize, setImageSize] = useState({ width: 1024, height: 1024 });
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('darkMode') === 'true';
  });
  const [dimensionSelections, setDimensionSelections] = useState({});

  // Persist dark mode preference
  useEffect(() => {
    localStorage.setItem('darkMode', darkMode);
    if (darkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [darkMode]);

  // Auto-load GEBCO layers on mount
  useEffect(() => {
    handleWMSUrlSubmit(wmsUrl);
  }, []);


  const handleWMSUrlSubmit = useCallback(async (url) => {
    setWmsUrl(url);
    setLoading(true);
    setError(null);
    setLayers([]);
    setSelectedLayers([]);

    try {
      // Build the GetCapabilities URL
      // Handle both bare URLs and URLs with existing parameters
      const separator = url.includes('?') ? '&' : '?';
      const capabilitiesUrl = `${url}${separator}SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0`;

      // Use the local proxy server
      const proxyUrl = `http://localhost:3001/proxy?url=${encodeURIComponent(capabilitiesUrl)}`;

      const response = await fetch(proxyUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch WMS capabilities: ${response.statusText}`);
      }

      const text = await response.text();

      // Parse XML to extract layer information
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(text, 'text/xml');

      if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
        throw new Error('Invalid WMS response. Make sure the URL is correct.');
      }

      // Extract layers from the GetCapabilities response
      const layerElements = xmlDoc.getElementsByTagName('Layer');
      const layerList = [];
      const seenNames = new Set();

      for (let i = 0; i < layerElements.length; i++) {
        const layerEl = layerElements[i];
        const nameEl = layerEl.getElementsByTagName('Name')[0];
        const titleEl = layerEl.getElementsByTagName('Title')[0];

        const name = nameEl?.textContent?.trim() || '';
        const title = titleEl?.textContent?.trim() || name || '';

        // Extract dimensions (TIME, RUN, FORECAST, etc) - handle case-insensitive names
        const dimensionElements = layerEl.getElementsByTagName('Dimension');
        const dimensions = {};

        for (let d = 0; d < dimensionElements.length; d++) {
          const dimEl = dimensionElements[d];
          let dimName = dimEl.getAttribute('name');
          const dimValues = dimEl.textContent?.trim() || '';

          if (dimName && dimValues) {
            // Normalize dimension name to uppercase for consistency
            const normalizedName = dimName.toUpperCase();

            // Parse comma-separated values
            const values = dimValues.split(',').map(v => v.trim()).filter(v => v);
            const defaultVal = dimEl.getAttribute('default');

            dimensions[normalizedName] = {
              values,
              default: defaultVal || values[values.length - 1] // Use default or last value
            };
          }
        }

        // Only add layers that have a name (skip container layers) and haven't been added
        if (name && !seenNames.has(name)) {
          seenNames.add(name);
          layerList.push({
            id: `${name}-${layerList.length}`,
            name,
            title,
            checked: false,
            dimensions: Object.keys(dimensions).length > 0 ? dimensions : null
          });
        }
      }

      if (layerList.length === 0) {
        console.warn('No layers found - XML structure:', xmlDoc.documentElement?.outerHTML?.substring(0, 500));
        throw new Error('No layers found in WMS service. Check that the URL is a valid WMS GetCapabilities endpoint.');
      }

      setLayers(layerList);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching WMS capabilities:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLayerToggle = useCallback((layerId) => {
    setSelectedLayers(prev => {
      if (prev.includes(layerId)) {
        return prev.filter(id => id !== layerId);
      } else {
        return [...prev, layerId];
      }
    });
  }, []);

  const handleBboxChange = useCallback((newBbox) => {
    setBbox(newBbox);
  }, []);

  const handleDimensionChange = useCallback((layerId, dimensionName, selection) => {
    setDimensionSelections(prev => ({
      ...prev,
      [layerId]: {
        ...prev[layerId],
        [dimensionName]: selection
      }
    }));
  }, []);

  const handleExport = useCallback(async (format) => {
    if (!bbox || selectedLayers.length === 0) {
      alert('Please draw a bounding box and select at least one layer');
      return;
    }

    // Get the actual layer names from selectedLayers IDs
    const selectedLayerNames = selectedLayers
      .map(id => layers.find(l => l.id === id)?.name)
      .filter(Boolean);

    if (selectedLayerNames.length === 0) {
      alert('No valid layers selected');
      return;
    }

    try {
      // Prepare layer info with dimension selections
      const layerInfo = selectedLayers.map(id => {
        const layer = layers.find(l => l.id === id);
        return {
          name: layer.name,
          dimensions: dimensionSelections[id] || {}
        };
      });

      await window.exportToKML(
        wmsUrl,
        layerInfo,
        bbox,
        format === 'kmz',
        imageSize
      );
    } catch (err) {
      alert(`Export failed: ${err.message}`);
      console.error('Export error:', err);
    }
  }, [bbox, selectedLayers, layers, wmsUrl, dimensionSelections]);

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="header-content">
          <div>
            <h1>🗺️ WMS to KML/KMZ Converter</h1>
            <p>Draw a bounding box on the map, select WMS layers, and export as KML/KMZ</p>
          </div>
          <div className="header-buttons">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="theme-toggle-btn"
              title={darkMode ? 'Light mode' : 'Dark mode'}
            >
              {darkMode ? '☀️' : '🌙'}
            </button>
            <VerifyKMZButton />
          </div>
        </div>
      </header>

      <div className="app-layout">
        <aside className="app-sidebar">
          <section className="sidebar-section">
            <h2>WMS Server</h2>
            <WMSServerInput
              onSubmit={handleWMSUrlSubmit}
              loading={loading}
              defaultUrl={wmsUrl}
            />
            {error && <div className="error-message">{error}</div>}
          </section>

          {layers.length > 0 && (
            <>
              <section className="sidebar-section">
                <h2>Image Size</h2>
                <ImageSizeControls onSizeChange={setImageSize} />
              </section>

              <section className="sidebar-section">
                <h2>Available Layers</h2>
                <LayerSelector
                  layers={layers}
                  selectedLayers={selectedLayers}
                  onToggle={handleLayerToggle}
                />
              </section>

              <section className="sidebar-section">
                <h2>Bounding Box</h2>
                <BBoxInput bbox={bbox} onBboxChange={handleBboxChange} />
              </section>

              {selectedLayers.some(id => {
                const layer = layers.find(l => l.id === id);
                return layer && layer.dimensions && layer.dimensions.TIME;
              }) && (
                <section className="sidebar-section">
                  <TimeSelector
                    layers={layers}
                    selectedLayers={selectedLayers}
                    dimensionSelections={dimensionSelections}
                    onDimensionChange={handleDimensionChange}
                  />
                </section>
              )}

              <section className="sidebar-section">
                <ExportButton
                  enabled={bbox !== null && selectedLayers.length > 0}
                  onExport={handleExport}
                />
              </section>
            </>
          )}
        </aside>

        <main className="app-main">
          <div className="map-container">
            <Map
              onBboxChange={handleBboxChange}
              wmsUrl={wmsUrl}
              selectedLayers={selectedLayers.map(id => layers.find(l => l.id === id)?.name).filter(Boolean)}
              onMapRef={setMapRef}
              bbox={bbox}
              darkMode={darkMode}
              dimensionSelections={dimensionSelections}
              allLayers={layers}
              selectedLayerIds={selectedLayers}
            />
          </div>

          <div className="preview-container">
            <KMLPreview
              wmsUrl={wmsUrl}
              selectedLayers={selectedLayers}
              bbox={bbox}
              layers={layers}
              imageSize={imageSize}
              dimensionSelections={dimensionSelections}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;

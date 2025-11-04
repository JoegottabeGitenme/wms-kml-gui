import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Simple drawing control without leaflet-draw
function SimpleDrawControl({ onBboxChange }) {
  const map = useMap();
  const drawingStateRef = useRef({
    isDrawingMode: false,
    isDrawing: false,
    startPoint: null,
    rectangle: null,
    button: null
  });

  useEffect(() => {
    if (!map) return;

    const state = drawingStateRef.current;
    let controlInstance = null;

    // Create a custom draw button
    const drawButton = L.Control.extend({
      options: {
        position: 'topright'
      },
      onAdd: (map) => {
        const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
        const button = L.DomUtil.create('a', 'leaflet-control-draw-btn', container);
        button.href = '#';
        button.title = 'Toggle drawing mode';
        button.innerHTML = 'Drawing: OFF';
        button.style.fontSize = '12px';
        button.style.width = 'auto';
        button.style.height = 'auto';
        button.style.lineHeight = '1.5';
        button.style.padding = '6px 8px';
        button.style.textAlign = 'center';
        button.style.cursor = 'pointer';
        button.style.userSelect = 'none';
        button.style.whiteSpace = 'nowrap';

        state.button = button;

        L.DomEvent.disableClickPropagation(button);
        L.DomEvent.on(button, 'click', (e) => {
          L.DomEvent.preventDefault(e);
          state.isDrawingMode = !state.isDrawingMode;
          state.isDrawing = false;
          state.startPoint = null;

          // Remove rectangle if exists
          if (state.rectangle) {
            map.removeLayer(state.rectangle);
            state.rectangle = null;
          }

          // Update button text and visual feedback
          if (state.isDrawingMode) {
            button.innerHTML = 'Drawing: ON';
            button.style.backgroundColor = '#e8f5e9';
            button.style.borderBottom = '3px solid #4caf50';
          } else {
            button.innerHTML = 'Drawing: OFF';
            button.style.backgroundColor = '';
            button.style.borderBottom = '';
          }
        });

        return container;
      }
    });

    controlInstance = new drawButton();
    map.addControl(controlInstance);

    // Handle map clicks for drawing
    const handleMapClick = (e) => {
      if (!state.isDrawingMode) return;

      if (!state.isDrawing) {
        // First click - start drawing
        state.isDrawing = true;
        state.startPoint = e.latlng;

        // Remove old rectangle if exists
        if (state.rectangle) {
          map.removeLayer(state.rectangle);
        }

        // Create rectangle
        state.rectangle = L.rectangle([e.latlng, e.latlng], {
          color: '#3388ff',
          weight: 2,
          opacity: 0.7,
          fill: true,
          fillColor: '#3388ff',
          fillOpacity: 0.1
        }).addTo(map);
      } else {
        // Second click - finish drawing
        state.isDrawing = false;
        const endPoint = e.latlng;
        const bounds = [state.startPoint, endPoint];

        if (state.rectangle) {
          state.rectangle.setBounds(bounds);

          // Extract bbox
          const boundsObj = state.rectangle.getBounds();
          onBboxChange({
            north: boundsObj.getNorth(),
            south: boundsObj.getSouth(),
            east: boundsObj.getEast(),
            west: boundsObj.getWest()
          });
        }

        // Keep drawing mode on for multiple rectangles
        // state.isDrawingMode = false;
      }
    };

    const handleMouseMove = (e) => {
      if (!state.isDrawingMode || !state.isDrawing || !state.startPoint) return;

      const bounds = [state.startPoint, e.latlng];
      if (state.rectangle) {
        state.rectangle.setBounds(bounds);
      }
    };

    map.on('click', handleMapClick);
    map.on('mousemove', handleMouseMove);

    return () => {
      map.off('click', handleMapClick);
      map.off('mousemove', handleMouseMove);
      if (state.rectangle) {
        map.removeLayer(state.rectangle);
        state.rectangle = null;
      }
      if (controlInstance) {
        map.removeControl(controlInstance);
      }
    };
  }, [map, onBboxChange]);

  return null;
}

function Map({ onBboxChange, wmsUrl, selectedLayers, onMapRef, bbox, darkMode, dimensionSelections, allLayers, selectedLayerIds }) {
  const mapRef = useRef(null);
  const wmsLayersRef = useRef([]);
  const bboxRectangleRef = useRef(null);
  const baseLayerRef = useRef(null);

  // Initialize map reference
  useEffect(() => {
    if (mapRef.current) {
      onMapRef(mapRef.current);
    }
  }, [onMapRef]);


  // Display bbox rectangle on map when it changes
  useEffect(() => {
    if (!mapRef.current || !bbox) {
      // Remove rectangle if no bbox
      if (bboxRectangleRef.current) {
        mapRef.current?.removeLayer(bboxRectangleRef.current);
        bboxRectangleRef.current = null;
      }
      return;
    }

    // Create bounds from bbox
    const bounds = [[bbox.south, bbox.west], [bbox.north, bbox.east]];

    // If rectangle exists, just update its bounds (no removal/re-addition)
    if (bboxRectangleRef.current) {
      bboxRectangleRef.current.setBounds(bounds, { animate: false });
    } else {
      // Create new rectangle only if it doesn't exist
      bboxRectangleRef.current = L.rectangle(bounds, {
        color: '#3388ff',
        weight: 2,
        opacity: 0.8,
        fill: true,
        fillColor: '#3388ff',
        fillOpacity: 0.1,
        dashArray: '5, 5' // dashed line to indicate manual bbox
      }).addTo(mapRef.current);
    }
  }, [bbox]);

  // Add WMS layers to map
  useEffect(() => {
    if (!mapRef.current) return;

    if (!wmsUrl || selectedLayers.length === 0) {
      // Remove existing WMS layers
      wmsLayersRef.current.forEach(layer => {
        mapRef.current?.removeLayer(layer);
      });
      wmsLayersRef.current = [];
      return;
    }

    // Remove old WMS layers
    wmsLayersRef.current.forEach(layer => {
      mapRef.current.removeLayer(layer);
    });
    wmsLayersRef.current = [];

    // Add new WMS layers
    selectedLayers.forEach((layerName, index) => {
      try {
        const wmsParams = {
          layers: layerName,
          format: 'image/png',
          transparent: true,
          version: '1.1.1',
          opacity: 0.7,
          zIndex: 100 + index
        };

        // Add TIME parameter if selected for this layer
        if (dimensionSelections && allLayers && selectedLayerIds) {
          const layerId = selectedLayerIds[index];
          const timeSelection = dimensionSelections[layerId]?.TIME;
          if (timeSelection && timeSelection.selectedTimes && timeSelection.selectedTimes.length > 0) {
            // Use the first selected time for the map display
            wmsParams.time = timeSelection.selectedTimes[0];
          }
        }

        const wmsLayer = L.tileLayer.wms(wmsUrl, wmsParams);

        wmsLayer.addTo(mapRef.current);
        wmsLayersRef.current.push(wmsLayer);
      } catch (err) {
        console.error(`Failed to add WMS layer ${layerName}:`, err);
      }
    });
  }, [wmsUrl, selectedLayers, dimensionSelections, allLayers, selectedLayerIds]);

  return (
    <MapContainer
      center={[20, 0]}
      zoom={2}
      style={{ height: '100%', width: '100%' }}
      ref={mapRef}
    >
      {/* Default tile layer - based on current theme */}
      {darkMode ? (
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          maxZoom={19}
        />
      ) : (
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
      )}
      <SimpleDrawControl onBboxChange={onBboxChange} />
    </MapContainer>
  );
}

export default Map;

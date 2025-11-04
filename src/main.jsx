import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { createKML, createKMZ } from './utils/kmlExport.js'

// Expose export function globally for use in App.jsx
window.exportToKML = async (wmsUrl, layerNames, bbox, asKmz = false, imageSize = { width: 1024, height: 1024 }) => {
  if (asKmz) {
    return createKMZ(wmsUrl, layerNames, bbox, imageSize);
  } else {
    return createKML(wmsUrl, layerNames, bbox, imageSize);
  }
};

createRoot(document.getElementById('root')).render(
  <App />
)

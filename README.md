# WMS to KML/KMZ Converter

A web application for drawing bounding boxes on a map, selecting WMS (Web Map Service) layers, and exporting them as KML or KMZ files.

## Features

- **Interactive Map**: Draw bounding boxes on an OpenStreetMap base layer
- **WMS Integration**: Query and display layers from any WMS server
- **Layer Selection**: Select multiple WMS layers to include in export
- **KML/KMZ Export**: Generate KML files or compressed KMZ files with embedded images
- **CORS Proxy**: Built-in proxy server to handle CORS restrictions from WMS servers
- **Responsive Design**: Works on desktop and tablet devices

## Quick Start

Simply run:

```bash
npm run dev
```

This single command will:
1. Start the CORS proxy server on `http://localhost:3001`
2. Start the Vite development server on `http://localhost:5173`
3. Automatically open the app in your browser

Press `Ctrl+C` to stop both servers.

## Usage

1. **Load WMS Server**:
   - Enter a WMS server URL (e.g., `http://example.com/wms`)
   - Click "Load Layers" to fetch available layers

2. **Select Layers**:
   - Check the layers you want to include in your export
   - You can select multiple layers

3. **Draw Bounding Box**:
   - Click the rectangle tool in the top-right of the map
   - Draw a rectangle on the map to define your area of interest
   - The coordinates will display in the sidebar

4. **Export**:
   - Choose "Export as KML" for a single XML file with layer references
   - Choose "Export as KMZ" for a compressed file with embedded images
   - The file will download automatically

## Architecture

### Frontend
- **React 19**: UI framework
- **Leaflet**: Interactive map
- **react-leaflet**: React wrapper for Leaflet
- **leaflet-draw**: Bounding box drawing tools
- **JSZip**: KMZ file generation
- **file-saver**: File download functionality

### Backend
- **Express**: Node.js server
- **CORS**: Cross-Origin Resource Sharing middleware
- **Axios**: HTTP client for WMS requests

## Project Structure

```
src/
├── components/
│   ├── Map.jsx                 # Leaflet map component
│   ├── WMSServerInput.jsx      # WMS URL input form
│   ├── LayerSelector.jsx       # Layer checkboxes
│   └── ExportButton.jsx        # Export buttons
├── utils/
│   └── kmlExport.js            # KML/KMZ generation utilities
├── server/
│   └── proxy.js                # CORS proxy server
├── App.jsx                     # Main app component
└── main.jsx                    # Entry point
```

## Environment

- Node.js 16+
- npm 8+

## Dependencies

### Production
- react: UI framework
- react-dom: React DOM rendering
- react-leaflet: React Leaflet integration
- leaflet: Interactive maps
- leaflet-draw: Drawing tools
- jszip: ZIP file creation
- file-saver: File downloads
- axios: HTTP client
- express: Web server
- cors: CORS middleware

## Development

```bash
# Install dependencies
npm install

# Start development (both frontend and backend)
npm run dev

# Start only frontend
npm run dev:frontend

# Start only backend
npm run dev:backend

# Build for production
npm build
```

## WMS Server Examples

- **USGS WMS**: `https://basemap.nationalmap.gov/arcgis/services/USGSTopo/MapServer/WmsServer`
- **OpenStreetMap WMS**: `https://ows.mundialis.de/services/service`
- **NASA GIBS**: `https://map1.vis.earthdata.nasa.gov/wmts-webmerc/MODIS_Terra_CorrectedReflectance_TrueColor/default/`

## Known Limitations

- CORS: The proxy handles CORS issues, but the WMS server must be accessible from the proxy
- Large exports: Exporting many high-resolution layers may create large KMZ files
- Performance: Drawing or selecting many layers may impact performance on lower-end devices

## Troubleshooting

### Port Already in Use
If port 3001 or 5173 is already in use:
- Kill the process using the port
- Or modify the port numbers in `src/server/proxy.js` and `vite.config.js`

### WMS Server Connection Issues
- Ensure the WMS URL is correct and accessible
- Check the browser console for error messages
- Some WMS servers may require authentication

### Large File Downloads
- KMZ files with embedded images can be large
- Consider exporting fewer layers or reducing the bounding box area
- Use KML format if you only need layer references

## License

MIT

## Support

For issues and feature requests, please refer to the project repository.

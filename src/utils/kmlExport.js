/**
 * KML/KMZ Export Utilities
 * Handles generation of KML files and packaging into KMZ archives
 */

import JSZip from 'jszip';
import { saveAs } from 'file-saver';

/**
 * Generate KML string with ground overlays for WMS images
 */
export function generateKML(layerName, bbox, imageDataUri, imageFilename = 'overlay.png') {
  const isLocalReference = imageDataUri.startsWith('images/');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(layerName)}</name>
    <description>WMS Layer exported from WMS KML GUI</description>
    <Style id="defaultStyle">
      <LineStyle>
        <color>ff0000ff</color>
        <width>2</width>
      </LineStyle>
    </Style>
    <GroundOverlay>
      <name>${escapeXml(layerName)}</name>
      <description>WMS ground overlay for ${escapeXml(layerName)}</description>
      <Icon>
        <href>${isLocalReference ? imageDataUri : imageDataUri.substring(0, 100)}...</href>
        <viewBoundScale>0.75</viewBoundScale>
      </Icon>
      <LatLonBox>
        <north>${bbox.north}</north>
        <south>${bbox.south}</south>
        <east>${bbox.east}</east>
        <west>${bbox.west}</west>
        <rotation>0</rotation>
      </LatLonBox>
    </GroundOverlay>
  </Document>
</kml>`;
}

/**
 * Create a shortened filename-safe version of layer names
 */
function getLayerShortName(layerNames) {
  if (!layerNames || layerNames.length === 0) return 'export';

  // Take first 3 letters of each layer name, join with underscores
  // Convert to uppercase for visibility
  const shortened = layerNames
    .map(name => {
      // Remove common prefixes like "MRMS_" or "WMS_"
      const cleaned = name.replace(/^(MRMS_|WMS_|GEBCO_)/i, '');
      // Take first word or first 6 characters
      const firstPart = cleaned.split('_')[0] || cleaned;
      return firstPart.substring(0, 6).toUpperCase();
    })
    .join('_');

  // Limit total length to keep filename reasonable
  return shortened.substring(0, 30);
}

/**
 * Escape XML special characters
 */
function escapeXml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Convert data URI to blob
 */
function dataUriToBlob(dataUri) {
  const arr = dataUri.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  const n = bstr.length;
  const u8arr = new Uint8Array(n);

  for (let i = 0; i < n; i++) {
    u8arr[i] = bstr.charCodeAt(i);
  }

  return new Blob([u8arr], { type: mime });
}

/**
 * Fetch WMS image via proxy
 */
export async function fetchWMSImage(
  wmsUrl,
  layerName,
  bbox,
  imageSize = { width: 1024, height: 1024 },
  timeValue = null
) {
  const width = imageSize.width || 1024;
  const height = imageSize.height || 1024;

  // Handle both bare URLs and URLs with existing parameters
  const separator = wmsUrl.includes('?') ? '&' : '?';
  let getMapUrl =
    `${wmsUrl}${separator}SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap` +
    `&LAYERS=${encodeURIComponent(layerName)}` +
    `&BBOX=${bbox.west},${bbox.south},${bbox.east},${bbox.north}` +
    `&WIDTH=${width}&HEIGHT=${height}` +
    `&SRS=EPSG:4326&FORMAT=image/png&TRANSPARENT=true`;

  // Add TIME parameter if provided
  if (timeValue) {
    getMapUrl += `&TIME=${encodeURIComponent(timeValue)}`;
  }

  // Use the local proxy
  const proxyUrl = `http://localhost:3001/proxy?url=${encodeURIComponent(getMapUrl)}&blob=true`;

  try {
    const response = await fetch(proxyUrl);
    if (!response.ok) {
      throw new Error(`WMS request failed: ${response.statusText}`);
    }

    const blob = await response.blob();

    // Validate that we got an image
    if (!blob.type.startsWith('image/')) {
      throw new Error(`Invalid response from WMS server. Expected image, got ${blob.type}`);
    }

    return blob;
  } catch (err) {
    console.error(`Failed to fetch WMS image for layer ${layerName}:`, err);
    throw err;
  }
}

/**
 * Create KMZ file from WMS layers with optional TIME dimensions
 */
export async function createKMZ(wmsUrl, layerInfo, bbox, imageSize = { width: 1024, height: 1024 }) {
  const zip = new JSZip();
  const timestamp = new Date().toISOString();
  const timestampDisplay = new Date().toLocaleString();

  // Extract layer names and time bounds for display
  const layerNames = Array.isArray(layerInfo)
    ? (typeof layerInfo[0] === 'string' ? layerInfo : layerInfo.map(l => l.name))
    : [];
  const layersDisplay = layerNames.join(', ');

  // Build time bounds description
  let timeBoundsDisplay = '';
  if (Array.isArray(layerInfo) && layerInfo.length > 0 && typeof layerInfo[0] === 'object') {
    const timeSelections = layerInfo
      .filter(l => l.dimensions && l.dimensions.TIME && l.dimensions.TIME.selectedTimes)
      .map(l => ({
        name: l.name,
        times: l.dimensions.TIME.selectedTimes,
        startTime: l.dimensions.TIME.selectedTimes[0],
        endTime: l.dimensions.TIME.selectedTimes[l.dimensions.TIME.selectedTimes.length - 1]
      }));

    if (timeSelections.length > 0) {
      timeBoundsDisplay = '\nTime Bounds:\n';
      timeSelections.forEach(sel => {
        timeBoundsDisplay += `  ${sel.name}: ${sel.startTime} to ${sel.endTime} (${sel.times.length} timesteps)\n`;
      });
    }
  }

  let kmlContent = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:xal="urn:oasis:names:tc:ciq:xsdschema:xAL:2.0">
  <Document>
    <name>WMS Export - ${layerNames.length} Layer(s)</name>
    <description>WMS layers exported from WMS KML GUI
Exported: ${escapeXml(timestampDisplay)}
Layers: ${escapeXml(layersDisplay)}
Bounding Box: N=${bbox.north}, S=${bbox.south}, E=${bbox.east}, W=${bbox.west}${timeBoundsDisplay ? '\n' + timeBoundsDisplay.trim() : ''}</description>
    <Style id="defaultStyle">
      <LineStyle>
        <color>ff0000ff</color>
        <width>2</width>
      </LineStyle>
    </Style>`;

  const imagesFolder = zip.folder('images');
  let imageIndex = 0;

  // Fetch and process each layer
  for (const layerItem of layerInfo) {
    const layerName = typeof layerItem === 'string' ? layerItem : layerItem.name;
    const dimensions = typeof layerItem === 'string' ? {} : (layerItem.dimensions || {});

    // Get timesteps if TIME dimension is selected
    const timeSelection = dimensions.TIME;
    const timesteps = timeSelection && timeSelection.selectedTimes ? timeSelection.selectedTimes : [null];

    try {
      console.log(`Fetching WMS images for layer: ${layerName}`, timeSelection ? `(${timesteps.length} timesteps)` : '');

      // Fetch image for each timestep
      for (const timeValue of timesteps) {
        const imageBlob = await fetchWMSImage(wmsUrl, layerName, bbox, imageSize, timeValue);
        const imageFilename = `layer_${imageIndex}.png`;

        // Add image to zip
        imagesFolder.file(imageFilename, imageBlob);

        // Create descriptive name for this overlay
        const overlayName = timeValue ? `${layerName} - ${timeValue}` : layerName;

        // Add ground overlay to KML
        kmlContent += `
    <GroundOverlay>
      <name>${escapeXml(overlayName)}</name>
      <Icon>
        <href>images/${imageFilename}</href>
        <viewBoundScale>0.75</viewBoundScale>
      </Icon>
      <LatLonBox>
        <north>${bbox.north}</north>
        <south>${bbox.south}</south>
        <east>${bbox.east}</east>
        <west>${bbox.west}</west>
        <rotation>0</rotation>
      </LatLonBox>
    </GroundOverlay>`;

        imageIndex++;
      }
    } catch (err) {
      console.error(`Skipping layer ${layerName}: ${err.message}`);
      // Continue with next layer
    }
  }

  kmlContent += `
  </Document>
</kml>`;

  // Add KML to zip
  zip.file('doc.kml', kmlContent);

  // Generate and download
  const content = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const dateStr = timestamp.split('T')[0];
  const timeStr = timestamp.split('T')[1].split('.')[0].replace(/:/g, '');
  const layerShort = getLayerShortName(layerNames);
  saveAs(content, `wms_export_${layerShort}_${dateStr}_${timeStr}.kmz`);
}

/**
 * Export single KML file with data URIs (supports TIME dimensions)
 */
export async function createKML(wmsUrl, layerInfo, bbox, imageSize = { width: 1024, height: 1024 }) {
  const timestamp = new Date().toISOString();
  const timestampDisplay = new Date().toLocaleString();

  // Extract layer names and time bounds for display
  const layerNames = Array.isArray(layerInfo)
    ? (typeof layerInfo[0] === 'string' ? layerInfo : layerInfo.map(l => l.name))
    : [];
  const layersDisplay = layerNames.join(', ');

  // Build time bounds description
  let timeBoundsDisplay = '';
  if (Array.isArray(layerInfo) && layerInfo.length > 0 && typeof layerInfo[0] === 'object') {
    const timeSelections = layerInfo
      .filter(l => l.dimensions && l.dimensions.TIME && l.dimensions.TIME.selectedTimes)
      .map(l => ({
        name: l.name,
        times: l.dimensions.TIME.selectedTimes,
        startTime: l.dimensions.TIME.selectedTimes[0],
        endTime: l.dimensions.TIME.selectedTimes[l.dimensions.TIME.selectedTimes.length - 1]
      }));

    if (timeSelections.length > 0) {
      timeBoundsDisplay = '\nTime Bounds:\n';
      timeSelections.forEach(sel => {
        timeBoundsDisplay += `  ${sel.name}: ${sel.startTime} to ${sel.endTime} (${sel.times.length} timesteps)\n`;
      });
    }
  }

  let kmlContent = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:xal="urn:oasis:names:tc:ciq:xsdschema:xAL:2.0">
  <Document>
    <name>WMS Export - ${layerNames.length} Layer(s)</name>
    <description>WMS layers exported from WMS KML GUI
Exported: ${escapeXml(timestampDisplay)}
Layers: ${escapeXml(layersDisplay)}
Bounding Box: N=${bbox.north}, S=${bbox.south}, E=${bbox.east}, W=${bbox.west}${timeBoundsDisplay ? '\n' + timeBoundsDisplay.trim() : ''}</description>
    <Style id="defaultStyle">
      <LineStyle>
        <color>ff0000ff</color>
        <width>2</width>
      </LineStyle>
    </Style>`;

  // For KML, we'll reference the WMS layers via their URLs
  // (embedded images would make the file too large)
  for (const layerItem of layerInfo) {
    const layerName = typeof layerItem === 'string' ? layerItem : layerItem.name;
    const dimensions = typeof layerItem === 'string' ? {} : (layerItem.dimensions || {});

    // Get timesteps if TIME dimension is selected
    const timeSelection = dimensions.TIME;
    const timesteps = timeSelection && timeSelection.selectedTimes ? timeSelection.selectedTimes : [null];

    const width = imageSize.width || 1024;
    const height = imageSize.height || 1024;

    // Create an overlay for each timestep
    for (const timeValue of timesteps) {
      // Handle both bare URLs and URLs with existing parameters
      const separator = wmsUrl.includes('?') ? '&' : '?';
      let getMapUrl =
        `${wmsUrl}${separator}SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap` +
        `&LAYERS=${encodeURIComponent(layerName)}` +
        `&BBOX=${bbox.west},${bbox.south},${bbox.east},${bbox.north}` +
        `&WIDTH=${width}&HEIGHT=${height}` +
        `&SRS=EPSG:4326&FORMAT=image/png&TRANSPARENT=true`;

      // Add TIME parameter if provided
      if (timeValue) {
        getMapUrl += `&TIME=${encodeURIComponent(timeValue)}`;
      }

      const overlayName = timeValue ? `${layerName} - ${timeValue}` : layerName;

      kmlContent += `
    <GroundOverlay>
      <name>${escapeXml(overlayName)}</name>
      <Icon>
        <href>${escapeXml(getMapUrl)}</href>
        <viewBoundScale>0.75</viewBoundScale>
      </Icon>
      <LatLonBox>
        <north>${bbox.north}</north>
        <south>${bbox.south}</south>
        <east>${bbox.east}</east>
        <west>${bbox.west}</west>
        <rotation>0</rotation>
      </LatLonBox>
    </GroundOverlay>`;
    }
  }

  kmlContent += `
  </Document>
</kml>`;

  // Create blob and download
  const blob = new Blob([kmlContent], { type: 'application/vnd.google-earth.kml+xml' });
  const dateStr = timestamp.split('T')[0];
  const timeStr = timestamp.split('T')[1].split('.')[0].replace(/:/g, '');
  const layerShort = getLayerShortName(layerNames);
  saveAs(blob, `wms_export_${layerShort}_${dateStr}_${timeStr}.kml`);
}

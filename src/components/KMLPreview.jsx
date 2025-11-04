import { useState } from 'react';

function KMLPreview({ wmsUrl, selectedLayers, bbox, layers, imageSize = { width: 1024, height: 1024 }, dimensionSelections = {} }) {
  const [kmlPreview, setKmlPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState('');

  // Helper function - escape XML special characters
  function escapeXml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  const generatePreview = async () => {
    if (!bbox || selectedLayers.length === 0) {
      setKmlPreview('Draw a bounding box and select at least one layer to preview KML');
      return;
    }

    setLoading(true);
    try {
      // Build layer info with dimension selections - same as export
      const layerInfo = selectedLayers.map(id => {
        const layer = layers.find(l => l.id === id);
        return {
          name: layer.name,
          dimensions: dimensionSelections[id] || {}
        };
      });

      const layerNames = layerInfo.map(l => l.name);
      const layersDisplay = layerNames.join(', ');
      const timestamp = new Date().toISOString();
      const timestampDisplay = new Date().toLocaleString();

      // Build time bounds description
      let timeBoundsDisplay = '';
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

      // Generate KML preview (same format as export)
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

      // Add ground overlays for each layer (with TIME support)
      for (const layerItem of layerInfo) {
        const layerName = layerItem.name;
        const dimensions = layerItem.dimensions || {};
        const timeSelection = dimensions.TIME;
        const timesteps = timeSelection && timeSelection.selectedTimes ? timeSelection.selectedTimes : [null];

        // Create an overlay for each timestep
        for (const timeValue of timesteps) {
          // Handle both bare URLs and URLs with existing parameters
          const separator = wmsUrl.includes('?') ? '&' : '?';
          let getMapUrl =
            `${wmsUrl}${separator}SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap` +
            `&LAYERS=${encodeURIComponent(layerName)}` +
            `&BBOX=${bbox.west},${bbox.south},${bbox.east},${bbox.north}` +
            `&WIDTH=${imageSize.width}&HEIGHT=${imageSize.height}` +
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

      setKmlPreview(kmlContent);
    } catch (err) {
      setKmlPreview(`Error generating preview: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(kmlPreview);
      setCopyFeedback('Copied!');
      setTimeout(() => setCopyFeedback(''), 2000); // Clear feedback after 2 seconds
    } catch (err) {
      setCopyFeedback('Failed to copy');
      setTimeout(() => setCopyFeedback(''), 2000);
    }
  };

  return (
    <div className="kml-preview-container">
      <div className="kml-preview-header">
        <h3>KML Preview</h3>
        <button
          onClick={generatePreview}
          disabled={!bbox || selectedLayers.length === 0 || loading}
          className="preview-btn"
        >
          {loading ? '⏳ Generating...' : '👁️ Generate Preview'}
        </button>
        {kmlPreview && (
          <button
            onClick={handleCopyToClipboard}
            className="copy-btn"
            title="Copy KML to clipboard"
          >
            {copyFeedback ? `✓ ${copyFeedback}` : '📋 Copy'}
          </button>
        )}
      </div>

      <div className="kml-preview-content">
        {!kmlPreview ? (
          <div className="kml-empty-state">
            <p>Draw a bounding box and select layers to see KML preview</p>
          </div>
        ) : (
          <code className="kml-code kml-highlighted">
            {renderHighlightedXml(prettifyXml(kmlPreview))}
          </code>
        )}
      </div>
    </div>
  );
}

// Render highlighted XML with syntax coloring
function renderHighlightedXml(xml) {
  // Split by lines
  const lines = xml.split('\n');

  return lines.map((line, idx) => {
    if (!line.trim()) {
      return (
        <div key={idx} className="kml-line">
          {'\n'}
        </div>
      );
    }

    // Regular expression to parse XML elements
    const parts = [];
    let lastIndex = 0;

    // Match: tags, attributes, attribute values, text content, and comments
    const regex = /(<[^>]+>)|("[^"]*")|('[^']*')|([^<]+)/g;
    let match;

    while ((match = regex.exec(line)) !== null) {
      // Add text before the match
      if (match.index > lastIndex) {
        parts.push({
          type: 'text',
          content: line.substring(lastIndex, match.index)
        });
      }

      if (match[1]) {
        // This is a tag
        const tag = match[1];
        if (tag.startsWith('<?')) {
          parts.push({ type: 'declaration', content: tag });
        } else if (tag.startsWith('<!')) {
          parts.push({ type: 'comment', content: tag });
        } else if (tag.startsWith('</')) {
          parts.push({ type: 'closing-tag', content: tag });
        } else {
          parts.push({ type: 'opening-tag', content: tag });
        }
      } else if (match[2] || match[3]) {
        // This is an attribute value
        parts.push({ type: 'attr-value', content: match[2] || match[3] });
      } else if (match[4]) {
        // This is text content
        const text = match[4];
        if (text.trim()) {
          parts.push({ type: 'text', content: text });
        } else if (text) {
          // Preserve whitespace between tags
          parts.push({ type: 'text', content: text });
        }
      }

      lastIndex = regex.lastIndex;
    }

    // Add any remaining text
    if (lastIndex < line.length) {
      parts.push({ type: 'text', content: line.substring(lastIndex) });
    }

    return (
      <div key={idx} className="kml-line">
        {parts.map((part, i) => (
          <span key={i} className={`kml-${part.type}`}>
            {part.content}
          </span>
        ))}
        {'\n'}
      </div>
    );
  });
}

// Simple XML prettifier
function prettifyXml(xml) {
  const INDENT = '  ';
  let formatted = '';
  let indentLevel = 0;

  const lines = xml.replace(/>\s*</g, '>\n<').split('\n');

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    // Check if line closes tags
    if (trimmed.startsWith('</')) {
      indentLevel = Math.max(0, indentLevel - 1);
    }

    formatted += INDENT.repeat(indentLevel) + trimmed + '\n';

    // Check if line opens tags (but not self-closing)
    if (trimmed.startsWith('<') && !trimmed.startsWith('</') && !trimmed.endsWith('/>') && !trimmed.includes('<?')) {
      // Count opening and closing tags
      const opens = (trimmed.match(/<[^/][^>]*>/g) || []).length;
      const closes = (trimmed.match(/<\/[^>]*>/g) || []).length;
      indentLevel += opens - closes;
    }
  });

  return formatted;
}

export default KMLPreview;

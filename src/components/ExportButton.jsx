import { useState } from 'react';

function ExportButton({ enabled, onExport }) {
  const [exporting, setExporting] = useState(false);

  const handleExport = async (format) => {
    setExporting(true);
    try {
      await onExport(format);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="export-buttons">
      <button
        onClick={() => handleExport('kml')}
        disabled={!enabled || exporting}
        className="export-btn export-kml"
        title="Export as KML (single file)"
      >
        {exporting ? '⏳ Exporting...' : '📥 Export as KML'}
      </button>
      <button
        onClick={() => handleExport('kmz')}
        disabled={!enabled || exporting}
        className="export-btn export-kmz"
        title="Export as KMZ (compressed with images)"
      >
        {exporting ? '⏳ Exporting...' : '📦 Export as KMZ'}
      </button>
      {!enabled && (
        <p className="export-hint">Draw a bounding box and select layers to export</p>
      )}
    </div>
  );
}

export default ExportButton;

import { useState } from 'react';
import JSZip from 'jszip';

function KMZVerifyModal({ onClose }) {
  const [verifyData, setVerifyData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedImage, setExpandedImage] = useState(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError('');
    setVerifyData(null);

    try {
      // Validate file is a KMZ (which is a ZIP)
      const arrayBuffer = await file.arrayBuffer();
      const zip = new JSZip();
      await zip.loadAsync(arrayBuffer);

      const files = Object.keys(zip.files);

      if (files.length === 0) {
        setError('KMZ file is empty');
        setLoading(false);
        return;
      }

      // Find doc.kml
      const kmlFile = files.find((f) => f === 'doc.kml');
      if (!kmlFile) {
        setError('doc.kml not found in KMZ');
        setLoading(false);
        return;
      }

      // Parse KML
      const kmlContent = await zip.file(kmlFile).async('string');

      // Parse XML
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(kmlContent, 'text/xml');

      if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
        setError('Invalid KML XML structure');
        setLoading(false);
        return;
      }

      // Extract information
      const kmlRoot = xmlDoc.getElementsByTagName('kml')[0];
      const document = kmlRoot?.getElementsByTagName('Document')[0];
      const documentName = document?.getElementsByTagName('name')[0]?.textContent || 'Unnamed';
      const groundOverlays = document?.getElementsByTagName('GroundOverlay') || [];
      const placemarks = document?.getElementsByTagName('Placemark') || [];
      const folders = document?.getElementsByTagName('Folder') || [];

      // Extract ground overlay details
      const overlayDetails = Array.from(groundOverlays).map((overlay) => {
        const name = overlay.getElementsByTagName('name')[0]?.textContent || 'Unnamed';
        const href = overlay.getElementsByTagName('href')[0]?.textContent;
        const latLonBox = overlay.getElementsByTagName('LatLonBox')[0];
        const north = latLonBox?.getElementsByTagName('north')[0]?.textContent;
        const south = latLonBox?.getElementsByTagName('south')[0]?.textContent;
        const east = latLonBox?.getElementsByTagName('east')[0]?.textContent;
        const west = latLonBox?.getElementsByTagName('west')[0]?.textContent;

        return {
          name,
          href,
          bounds: {
            north: north ? parseFloat(north).toFixed(4) : null,
            south: south ? parseFloat(south).toFixed(4) : null,
            east: east ? parseFloat(east).toFixed(4) : null,
            west: west ? parseFloat(west).toFixed(4) : null,
          },
        };
      });

      // Get image files from zip with data URLs
      const imageFileNames = files.filter((f) => /\.(png|jpg|jpeg|gif)$/i.test(f));
      const imageFilesWithData = await Promise.all(
        imageFileNames.map(async (imagePath) => {
          try {
            const imageData = await zip.file(imagePath).async('arraybuffer');
            const blob = new Blob([imageData]);
            const dataUrl = URL.createObjectURL(blob);
            return {
              name: imagePath,
              size: (blob.size / 1024).toFixed(2),
              dataUrl,
              blob,
            };
          } catch (err) {
            return {
              name: imagePath,
              size: 0,
              dataUrl: null,
              error: 'Failed to load image',
            };
          }
        })
      );

      setVerifyData({
        fileName: file.name,
        fileSize: (file.size / 1024 / 1024).toFixed(2),
        contents: files,
        documentName,
        groundOverlayCount: groundOverlays.length,
        placemarkCount: placemarks.length,
        folderCount: folders.length,
        overlayDetails,
        imageCount: imageFileNames.length,
        imageFiles: imageFilesWithData,
      });
    } catch (err) {
      setError(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Verify KMZ File</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {!verifyData ? (
            <div className="verify-upload">
              <label className="file-input-label">
                <input
                  type="file"
                  accept=".kmz,.zip"
                  onChange={handleFileChange}
                  disabled={loading}
                  className="file-input"
                />
                <span className="file-input-button">
                  {loading ? 'Analyzing...' : 'Choose KMZ File'}
                </span>
              </label>
              {error && <div className="verify-error">{error}</div>}
            </div>
          ) : (
            <div className="verify-results">
              <div className="verify-section">
                <h3>File Information</h3>
                <p><strong>Name:</strong> {verifyData.fileName}</p>
                <p><strong>Size:</strong> {verifyData.fileSize} MB</p>
              </div>

              <div className="verify-section">
                <h3>KML Document</h3>
                <p><strong>Name:</strong> {verifyData.documentName}</p>
              </div>

              <div className="verify-section">
                <h3>Structure</h3>
                <ul className="verify-list">
                  <li>Ground Overlays: <strong>{verifyData.groundOverlayCount}</strong></li>
                  <li>Placemarks: <strong>{verifyData.placemarkCount}</strong></li>
                  <li>Folders: <strong>{verifyData.folderCount}</strong></li>
                  <li>Images: <strong>{verifyData.imageCount}</strong></li>
                </ul>
              </div>

              {verifyData.overlayDetails.length > 0 && (
                <div className="verify-section">
                  <h3>Ground Overlays</h3>
                  <div className="overlay-list">
                    {verifyData.overlayDetails.map((overlay, idx) => (
                      <div key={idx} className="overlay-item">
                        <p className="overlay-name">{idx + 1}. {overlay.name}</p>
                        {overlay.href && (
                          <p className="overlay-href">
                            <small>Image: {overlay.href}</small>
                          </p>
                        )}
                        {overlay.bounds.north && (
                          <p className="overlay-bounds">
                            <small>
                              N: {overlay.bounds.north}°, S: {overlay.bounds.south}°,
                              E: {overlay.bounds.east}°, W: {overlay.bounds.west}°
                            </small>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {verifyData.imageCount > 0 && (
                <div className="verify-section">
                  <h3>Images ({verifyData.imageCount})</h3>
                  <div className="image-tabs">
                    {verifyData.imageFiles.map((image, idx) => (
                      <div key={idx} className="image-tab">
                        <button
                          className="image-tab-header"
                          onClick={() => setExpandedImage(expandedImage === idx ? null : idx)}
                        >
                          <span className="image-tab-toggle">
                            {expandedImage === idx ? '▼' : '▶'}
                          </span>
                          <span className="image-tab-name">{image.name}</span>
                          <span className="image-tab-size">({image.size} KB)</span>
                        </button>
                        {expandedImage === idx && (
                          <div className="image-tab-content">
                            {image.error ? (
                              <p className="image-error">{image.error}</p>
                            ) : image.dataUrl ? (
                              <img
                                src={image.dataUrl}
                                alt={image.name}
                                className="image-preview"
                              />
                            ) : (
                              <p className="image-loading">Loading...</p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="verify-section">
                <h3>Contents</h3>
                <div className="file-list">
                  {verifyData.contents.map((file, idx) => (
                    <small key={idx} className="file-item">{file}</small>
                  ))}
                </div>
              </div>

              {error && <div className="verify-error">{error}</div>}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="modal-button modal-button-primary">
            Close
          </button>
          {verifyData && (
            <button
              onClick={() => {
                setVerifyData(null);
                setError('');
              }}
              className="modal-button"
            >
              Check Another File
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default KMZVerifyModal;

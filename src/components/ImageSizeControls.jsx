import { useState } from 'react';

function ImageSizeControls({ onSizeChange }) {
  const [width, setWidth] = useState(1024);
  const [height, setHeight] = useState(1024);
  const [linkAspectRatio, setLinkAspectRatio] = useState(true);

  const handleWidthChange = (e) => {
    const newWidth = parseInt(e.target.value) || 1024;
    setWidth(newWidth);

    if (linkAspectRatio) {
      setHeight(newWidth);
    }

    onSizeChange({ width: newWidth, height: linkAspectRatio ? newWidth : height });
  };

  const handleHeightChange = (e) => {
    const newHeight = parseInt(e.target.value) || 1024;
    setHeight(newHeight);
    onSizeChange({ width, height: newHeight });
  };

  const handleAspectRatioToggle = () => {
    const newLinked = !linkAspectRatio;
    setLinkAspectRatio(newLinked);

    if (newLinked) {
      setHeight(width);
      onSizeChange({ width, height: width });
    } else {
      onSizeChange({ width, height });
    }
  };

  const handlePreset = (w, h) => {
    setWidth(w);
    setHeight(h);
    setLinkAspectRatio(w === h);
    onSizeChange({ width: w, height: h });
  };

  return (
    <div className="image-size-controls">
      <div className="size-input-group">
        <label htmlFor="width-input">
          <span className="size-label">Width</span>
          <input
            id="width-input"
            type="number"
            value={width}
            onChange={handleWidthChange}
            min="256"
            max="4096"
            step="128"
            className="size-input"
          />
          <span className="size-unit">px</span>
        </label>
      </div>

      <button
        onClick={handleAspectRatioToggle}
        className={`aspect-ratio-btn ${linkAspectRatio ? 'linked' : 'unlinked'}`}
        title={linkAspectRatio ? 'Linked aspect ratio' : 'Unlinked aspect ratio'}
      >
        {linkAspectRatio ? '🔗' : '🔓'}
      </button>

      <div className="size-input-group">
        <label htmlFor="height-input">
          <span className="size-label">Height</span>
          <input
            id="height-input"
            type="number"
            value={height}
            onChange={handleHeightChange}
            min="256"
            max="4096"
            step="128"
            className="size-input"
            disabled={linkAspectRatio}
          />
          <span className="size-unit">px</span>
        </label>
      </div>

      <div className="size-presets">
        <button
          onClick={() => handlePreset(512, 512)}
          className="preset-btn small"
          title="512x512 (small, fast)"
        >
          S
        </button>
        <button
          onClick={() => handlePreset(1024, 1024)}
          className="preset-btn medium"
          title="1024x1024 (medium)"
        >
          M
        </button>
        <button
          onClick={() => handlePreset(2048, 2048)}
          className="preset-btn large"
          title="2048x2048 (large)"
        >
          L
        </button>
        <button
          onClick={() => handlePreset(4096, 4096)}
          className="preset-btn xlarge"
          title="4096x4096 (very large, slow)"
        >
          XL
        </button>
      </div>

      <div className="size-info">
        <small>
          Resolution: <strong>{width}×{height}</strong>
        </small>
      </div>
    </div>
  );
}

export default ImageSizeControls;

import { useState, useEffect } from 'react';

function BBoxInput({ bbox, onBboxChange }) {
  const [north, setNorth] = useState(bbox?.north || '');
  const [south, setSouth] = useState(bbox?.south || '');
  const [east, setEast] = useState(bbox?.east || '');
  const [west, setWest] = useState(bbox?.west || '');
  const [error, setError] = useState('');

  // Update local state when bbox prop changes (from drawing on map)
  // Only update if the input is not currently focused (user is not editing)
  useEffect(() => {
    if (bbox && document.activeElement?.className !== 'bbox-coord-input') {
      setNorth(bbox.north.toFixed(6));
      setSouth(bbox.south.toFixed(6));
      setEast(bbox.east.toFixed(6));
      setWest(bbox.west.toFixed(6));
      setError('');
    }
  }, [bbox]);

  // Apply bbox when input values change (after short delay to avoid constant updates)
  useEffect(() => {
    const timer = setTimeout(() => {
      // Only apply if user is not currently editing (input not focused)
      if (document.activeElement?.className !== 'bbox-coord-input') {
        const n = parseFloat(north);
        const s = parseFloat(south);
        const e = parseFloat(east);
        const w = parseFloat(west);

        if (
          !isNaN(n) &&
          !isNaN(s) &&
          !isNaN(e) &&
          !isNaN(w) &&
          n > s &&
          e > w &&
          n <= 90 &&
          s >= -90 &&
          e <= 180 &&
          w >= -180
        ) {
          onBboxChange({
            north: n,
            south: s,
            east: e,
            west: w
          });
        }
      }
    }, 100); // Small delay to let user finish typing

    return () => clearTimeout(timer);
  }, [north, south, east, west, onBboxChange]);


  const handleInputChange = (value, setter) => {
    setter(value);
    setError('');
  };

  const handleKeyDown = (e) => {
    // Update bbox when user presses Enter
    if (e.key === 'Enter') {
      handleInputBlur();
    }
  };

  const roundTo025 = (value) => {
    // Round to nearest 0.25 increment
    return Math.round(value * 4) / 4;
  };

  const handleWheel = (e, currentValue, setter) => {
    e.preventDefault();

    const value = parseFloat(currentValue) || 0;
    const increment = e.deltaY > 0 ? -0.25 : 0.25; // Scroll down decreases, scroll up increases
    const newValue = roundTo025(value + increment);

    setter(newValue.toFixed(2));
  };

  const handleInputBlur = () => {
    // When user finishes editing with arrow keys or typing, validate and apply
    let n = parseFloat(north);
    let s = parseFloat(south);
    let e = parseFloat(east);
    let w = parseFloat(west);

    if (!isNaN(n) && !isNaN(s) && !isNaN(e) && !isNaN(w)) {
      // Constrain to 0.25 increments
      n = roundTo025(n);
      s = roundTo025(s);
      e = roundTo025(e);
      w = roundTo025(w);

      // Update display with rounded values
      setNorth(n.toFixed(2));
      setSouth(s.toFixed(2));
      setEast(e.toFixed(2));
      setWest(w.toFixed(2));

      if (n > s && e > w && n <= 90 && s >= -90 && e <= 180 && w >= -180) {
        onBboxChange({
          north: n,
          south: s,
          east: e,
          west: w
        });
        setError('');
      }
    }
  };

  return (
    <div className="bbox-input-container">
      <div className="bbox-input-grid">
        <div className="bbox-input-field">
          <label htmlFor="north-input">
            <span className="bbox-field-label">North</span>
            <input
              id="north-input"
              type="number"
              value={north}
              onChange={(e) => handleInputChange(e.target.value, setNorth)}
              onBlur={handleInputBlur}
              onKeyDown={handleKeyDown}
              onWheel={(e) => handleWheel(e, north, setNorth)}
              placeholder="90"
              min="-90"
              max="90"
              step="0.25"
              className="bbox-coord-input"
            />
            <span className="bbox-coord-unit">°</span>
          </label>
        </div>

        <div className="bbox-input-field">
          <label htmlFor="south-input">
            <span className="bbox-field-label">South</span>
            <input
              id="south-input"
              type="number"
              value={south}
              onChange={(e) => handleInputChange(e.target.value, setSouth)}
              onBlur={handleInputBlur}
              onKeyDown={handleKeyDown}
              onWheel={(e) => handleWheel(e, south, setSouth)}
              placeholder="-90"
              min="-90"
              max="90"
              step="0.25"
              className="bbox-coord-input"
            />
            <span className="bbox-coord-unit">°</span>
          </label>
        </div>

        <div className="bbox-input-field">
          <label htmlFor="east-input">
            <span className="bbox-field-label">East</span>
            <input
              id="east-input"
              type="number"
              value={east}
              onChange={(e) => handleInputChange(e.target.value, setEast)}
              onBlur={handleInputBlur}
              onKeyDown={handleKeyDown}
              onWheel={(e) => handleWheel(e, east, setEast)}
              placeholder="180"
              min="-180"
              max="180"
              step="0.25"
              className="bbox-coord-input"
            />
            <span className="bbox-coord-unit">°</span>
          </label>
        </div>

        <div className="bbox-input-field">
          <label htmlFor="west-input">
            <span className="bbox-field-label">West</span>
            <input
              id="west-input"
              type="number"
              value={west}
              onChange={(e) => handleInputChange(e.target.value, setWest)}
              onBlur={handleInputBlur}
              onKeyDown={handleKeyDown}
              onWheel={(e) => handleWheel(e, west, setWest)}
              placeholder="-180"
              min="-180"
              max="180"
              step="0.25"
              className="bbox-coord-input"
            />
            <span className="bbox-coord-unit">°</span>
          </label>
        </div>
      </div>

      {error && <div className="bbox-input-error">{error}</div>}
    </div>
  );
}

export default BBoxInput;

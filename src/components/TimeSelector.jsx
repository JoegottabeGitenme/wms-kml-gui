import { useState, useEffect, useRef } from 'react';

function TimeSelector({ layers, selectedLayers, dimensionSelections, onDimensionChange }) {
  const [showTimeControls, setShowTimeControls] = useState(false);

  // Check if any selected layer has TIME dimension
  const selectedLayersWithTime = selectedLayers
    .map(layerId => layers.find(l => l.id === layerId))
    .filter(l => l && l.dimensions && l.dimensions.TIME);

  // Only render if there are layers with TIME dimension
  if (selectedLayersWithTime.length === 0) {
    return <></>;
  }

  return (
    <div className="time-selector-container">
      <button
        onClick={() => setShowTimeControls(!showTimeControls)}
        className="time-selector-toggle"
      >
        {showTimeControls ? '⏱️ Time Controls (Hide)' : '⏱️ Time Controls (Show)'}
      </button>

      {showTimeControls && (
        <div className="time-selector-panel">
          {selectedLayersWithTime.map(layer => (
            <div key={layer.id} className="time-layer-controls">
              <h4>{layer.title || layer.name}</h4>

              {layer.dimensions.TIME && (
                <TimeDimensionControl
                  layerId={layer.id}
                  layerName={layer.name}
                  times={layer.dimensions.TIME.values}
                  selection={dimensionSelections[layer.id]?.TIME || {}}
                  onSelectionChange={(selection) => {
                    onDimensionChange(layer.id, 'TIME', selection);
                  }}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TimeDimensionControl({ layerId, layerName, times, selection, onSelectionChange }) {
  const [startIndex, setStartIndex] = useState(
    selection.startIndex !== undefined ? selection.startIndex : times.length - 1
  );
  const [count, setCount] = useState(selection.count !== undefined ? selection.count : 1);

  // Use ref to track if we've already notified about current selection to prevent loops
  const lastNotifiedRef = useRef(null);

  useEffect(() => {
    // Create a key to detect actual changes
    const currentKey = `${startIndex}-${count}-${times.length}`;

    // Only call onSelectionChange if the selection actually changed
    if (lastNotifiedRef.current !== currentKey) {
      lastNotifiedRef.current = currentKey;

      onSelectionChange({
        startIndex,
        count,
        selectedTimes: times.slice(startIndex, Math.min(startIndex + count, times.length))
      });
    }
  }, [startIndex, count, times, onSelectionChange]);

  const maxCount = times.length - startIndex;
  const endIndex = Math.min(startIndex + count - 1, times.length - 1);
  const selectedTimeRange = `${times[startIndex]} to ${times[endIndex]}`;

  return (
    <div className="time-dimension-control">
      <div className="time-control-row">
        <label>
          <span>Start Time:</span>
          <select
            value={startIndex}
            onChange={(e) => setStartIndex(parseInt(e.target.value))}
            className="time-select"
          >
            {times.map((time, idx) => (
              <option key={idx} value={idx}>
                {time}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="time-control-row">
        <label>
          <span>Number of Timesteps:</span>
          <input
            type="number"
            min="1"
            max={maxCount}
            value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(parseInt(e.target.value) || 1, maxCount)))}
            className="time-input"
          />
          <span className="time-info">
            {count === 1 ? '1 timestep' : `${count} timesteps`} available: {maxCount}
          </span>
        </label>
      </div>

      <div className="time-preview">
        <small>
          <strong>Selection:</strong> {selectedTimeRange}
          {count > 1 && ` (${count} total)`}
        </small>
      </div>
    </div>
  );
}

export default TimeSelector;

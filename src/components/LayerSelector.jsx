function LayerSelector({ layers, selectedLayers, onToggle }) {
  return (
    <div className="layer-selector">
      {layers.length === 0 ? (
        <p className="empty-state">No layers available</p>
      ) : (
        <div className="layer-list">
          {layers.map(layer => (
            <label key={layer.id} className="layer-checkbox">
              <input
                type="checkbox"
                checked={selectedLayers.includes(layer.id)}
                onChange={() => onToggle(layer.id)}
              />
              <span className="layer-name">{layer.title || layer.name}</span>
              {layer.name !== (layer.title || layer.name) && (
                <span className="layer-code">{layer.name}</span>
              )}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export default LayerSelector;

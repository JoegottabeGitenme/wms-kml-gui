import { useState } from 'react';

function WMSServerInput({ onSubmit, loading, defaultUrl = 'https://wms.gebco.net/mapserv' }) {
  const [url, setUrl] = useState(defaultUrl);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!url.trim()) {
      setError('Please enter a WMS server URL');
      return;
    }

    try {
      // Basic URL validation
      new URL(url);
      onSubmit(url);
    } catch (err) {
      setError('Invalid URL format');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="wms-input-form">
      <input
        type="text"
        placeholder="https://example.com/wms"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          setError('');
        }}
        disabled={loading}
        className="wms-input"
      />
      <button type="submit" disabled={loading} className="wms-button">
        {loading ? 'Loading...' : 'Load Layers'}
      </button>
      {error && <p className="input-error">{error}</p>}
      <p className="input-hint">Enter the base WMS server URL (without service parameters)</p>
    </form>
  );
}

export default WMSServerInput;

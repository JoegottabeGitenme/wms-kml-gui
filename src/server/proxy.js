/**
 * CORS Proxy Server for WMS Requests
 * Handles GET requests to WMS servers and returns responses with CORS headers
 * Runs on http://localhost:3001
 */

import express from 'express';
import cors from 'cors';
import axios from 'axios';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3001;

// Enable CORS for all routes
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'WMS CORS Proxy' });
});

/**
 * Proxy endpoint for WMS requests
 * Usage: /proxy?url=<encoded-wms-url>
 * Example: /proxy?url=http%3A%2F%2Fserver.com%2Fwms%3FSERVICE%3DWMS
 */
app.get('/proxy', async (req, res) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({ error: 'Missing url parameter' });
    }

    // Decode the URL
    let decodedUrl;
    try {
      decodedUrl = decodeURIComponent(url);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid URL encoding' });
    }

    // Validate that it's a proper URL
    try {
      new URL(decodedUrl);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }

    // Make the request to the WMS server
    const response = await axios.get(decodedUrl, {
      timeout: 30000,
      responseType: req.query.blob === 'true' ? 'arraybuffer' : 'text',
      headers: {
        'User-Agent': 'WMS-KML-GUI/1.0'
      }
    });

    // For binary responses (images)
    if (response.data instanceof Buffer || response.data instanceof ArrayBuffer) {
      res.set('Content-Type', response.headers['content-type'] || 'image/png');
      res.set('Cache-Control', 'public, max-age=3600');
      res.send(response.data);
    } else {
      // For text responses (XML, JSON)
      res.set('Content-Type', response.headers['content-type'] || 'text/xml');
      res.send(response.data);
    }
  } catch (error) {
    console.error('Proxy error:', error.message);

    if (error.response) {
      // The request was made and the server responded with a status code
      res.status(error.response.status).json({
        error: 'WMS server error',
        message: error.message,
        status: error.response.status
      });
    } else if (error.code === 'ECONNREFUSED') {
      res.status(503).json({
        error: 'Cannot connect to WMS server',
        message: 'The WMS server is not responding. Check the URL.'
      });
    } else if (error.code === 'ENOTFOUND') {
      res.status(404).json({
        error: 'WMS server not found',
        message: 'Could not resolve the WMS server hostname.'
      });
    } else {
      res.status(500).json({
        error: 'Proxy error',
        message: error.message
      });
    }
  }
});

/**
 * Direct proxy for any method and any path
 * Usage: /wms-pass?url=<encoded-url> for direct URL passing
 */
app.all('/wms-pass', async (req, res) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({ error: 'Missing url parameter' });
    }

    let decodedUrl;
    try {
      decodedUrl = decodeURIComponent(url);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid URL encoding' });
    }

    try {
      new URL(decodedUrl);
    } catch (err) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }

    const response = await axios({
      method: req.method,
      url: decodedUrl,
      data: req.body,
      timeout: 30000,
      responseType: req.query.blob === 'true' ? 'arraybuffer' : 'text',
      headers: {
        'User-Agent': 'WMS-KML-GUI/1.0'
      }
    });

    if (response.data instanceof Buffer || response.data instanceof ArrayBuffer) {
      res.set('Content-Type', response.headers['content-type'] || 'application/octet-stream');
      res.set('Cache-Control', 'public, max-age=3600');
      res.send(response.data);
    } else {
      res.set('Content-Type', response.headers['content-type'] || 'text/xml');
      res.send(response.data);
    }
  } catch (error) {
    console.error('WMS proxy error:', error.message);
    res.status(error.response?.status || 500).json({
      error: 'Proxy error',
      message: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`\n✅ CORS Proxy server running at http://localhost:${PORT}`);
  console.log(`   - Health check: http://localhost:${PORT}/health`);
  console.log(`   - Proxy endpoint: http://localhost:${PORT}/proxy?url=<encoded-wms-url>`);
  console.log(`\n`);
});

// Handle server errors
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

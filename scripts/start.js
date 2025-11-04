#!/usr/bin/env node

/**
 * WMS KML GUI - Unified Startup Script
 * Starts both the Vite dev server and the CORS proxy backend
 * Run with: npm run dev
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = dirname(__dirname);

const children = [];
let isShuttingDown = false;

// Handle graceful shutdown
const shutdown = (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n\n✋ Received ${signal}. Shutting down servers...`);

  children.forEach(child => {
    if (child && !child.killed) {
      child.kill('SIGTERM');
    }
  });

  // Force exit after 5 seconds if children don't terminate
  setTimeout(() => {
    console.log('Force closing...');
    process.exit(0);
  }, 5000);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// Start the backend proxy server
console.log('🚀 Starting WMS KML GUI...\n');
console.log('📡 Starting CORS proxy server...');

const backendServer = spawn('node', ['src/server/proxy.js'], {
  cwd: projectRoot,
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'development' }
});

children.push(backendServer);

backendServer.on('error', (err) => {
  console.error('❌ Backend server error:', err.message);
  process.exit(1);
});

backendServer.on('exit', (code) => {
  if (code !== 0 && !isShuttingDown) {
    console.error('❌ Backend server exited with code:', code);
    process.exit(1);
  }
});

// Wait a moment for backend to start, then start frontend
setTimeout(() => {
  console.log('\n🎨 Starting Vite dev server...\n');

  const frontendServer = spawn('npm', ['run', 'dev:frontend'], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'development' }
  });

  children.push(frontendServer);

  frontendServer.on('error', (err) => {
    console.error('❌ Frontend server error:', err.message);
    process.exit(1);
  });

  frontendServer.on('exit', (code) => {
    if (code !== 0 && !isShuttingDown) {
      console.error('❌ Frontend server exited with code:', code);
      process.exit(1);
    }
  });
}, 1000);

console.log('\n✨ Both servers starting. Press Ctrl+C to stop.\n');

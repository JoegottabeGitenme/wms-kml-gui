#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import AdmZip from 'adm-zip';
import { parseStringPromise } from 'xml2js';

async function verifyKMZ(kmzPath) {
  try {
    // Check if file exists
    if (!fs.existsSync(kmzPath)) {
      console.error(`Error: File not found: ${kmzPath}`);
      process.exit(1);
    }

    // Check if it's a file
    const stats = fs.statSync(kmzPath);
    if (!stats.isFile()) {
      console.error(`Error: ${kmzPath} is not a file`);
      process.exit(1);
    }

    console.log(`\n📦 Verifying KMZ: ${path.basename(kmzPath)}`);
    console.log(`📏 File size: ${(stats.size / 1024 / 1024).toFixed(2)} MB\n`);

    // Extract KMZ
    const zip = new AdmZip(kmzPath);
    const zipEntries = zip.getEntries();

    if (zipEntries.length === 0) {
      console.error('Error: KMZ file is empty');
      process.exit(1);
    }

    console.log('📂 Contents:');
    zipEntries.forEach((entry) => {
      const size = entry.getData().length;
      console.log(`  ${entry.entryName} (${(size / 1024).toFixed(2)} KB)`);
    });
    console.log();

    // Find and parse doc.kml
    const kmlEntry = zipEntries.find((entry) => entry.entryName === 'doc.kml');
    if (!kmlEntry) {
      console.error('Error: doc.kml not found in KMZ');
      process.exit(1);
    }

    const kmlContent = kmlEntry.getData().toString('utf8');
    console.log('✅ Found doc.kml\n');

    // Parse and validate KML XML
    try {
      const kml = await parseStringPromise(kmlContent);
      const kmlRoot = kml.kml;

      if (!kmlRoot) {
        console.error('Error: Invalid KML structure - no root kml element');
        process.exit(1);
      }

      console.log('📋 KML Structure:');
      const document = kmlRoot.Document?.[0];
      if (document) {
        const name = document.name?.[0] || 'Unnamed';
        console.log(`  Name: ${name}`);

        const folders = document.Folder || [];
        const placemarks = document.Placemark || [];
        const groundOverlays = document.GroundOverlay || [];

        console.log(`  Folders: ${folders.length}`);
        console.log(`  Placemarks: ${placemarks.length}`);
        console.log(`  Ground Overlays: ${groundOverlays.length}`);

        if (groundOverlays.length > 0) {
          console.log(`\n🖼️  Ground Overlays Details:`);
          groundOverlays.forEach((overlay, idx) => {
            const name = overlay.name?.[0] || `Overlay ${idx + 1}`;
            const href = overlay.Icon?.[0]?.href?.[0];
            const north = overlay.LatLonBox?.[0]?.north?.[0];
            const south = overlay.LatLonBox?.[0]?.south?.[0];
            const east = overlay.LatLonBox?.[0]?.east?.[0];
            const west = overlay.LatLonBox?.[0]?.west?.[0];

            console.log(`  ${idx + 1}. ${name}`);
            if (href) console.log(`     Image: ${href}`);
            if (north && south && east && west) {
              console.log(`     Bounds: N=${north}, S=${south}, E=${east}, W=${west}`);
            }
          });
        }
      }

      console.log('\n✅ KML is valid XML and properly structured\n');
    } catch (xmlErr) {
      console.error(`Error: Failed to parse KML XML: ${xmlErr.message}`);
      process.exit(1);
    }

    // Verify image files exist
    const imageFiles = zipEntries.filter((entry) => /\.(png|jpg|jpeg|gif)$/i.test(entry.entryName));
    if (imageFiles.length > 0) {
      console.log(`📸 Images found: ${imageFiles.length}`);
      imageFiles.forEach((img) => {
        const size = (img.getData().length / 1024).toFixed(2);
        console.log(`  ${img.entryName} (${size} KB)`);
      });
      console.log();
    }

    // Create extraction output directory
    const outputDir = path.join(path.dirname(kmzPath), `${path.parse(kmzPath).name}-extracted`);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Extract all files
    zip.extractAllTo(outputDir, true);

    console.log(`✅ KMZ verification passed!`);
    console.log(`📁 Extracted to: ${outputDir}\n`);
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

// Main
(async () => {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: node verify-kmz.js <path-to-kmz-file>');
    console.error('Example: node verify-kmz.js output.kmz');
    process.exit(1);
  }

  await verifyKMZ(args[0]);
})();

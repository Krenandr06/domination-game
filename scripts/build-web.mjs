// Copies the game's web files into www/, which Capacitor packages into the Android app.
// The game itself stays plain HTML in the repo root, so it still runs from any static host.
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const FILES = ['index.html', 'editor.html', 'level-format.js', 'manifest.webmanifest', 'sw.js',
  'icon-180.png', 'icon-192.png', 'icon-512.png', 'fonts'];

rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of FILES) cpSync(f, `www/${f}`, { recursive: true });
console.log(`Copied ${FILES.length} files to www/`);

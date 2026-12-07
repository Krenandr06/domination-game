// Turns store/raw/ captures into the Play Store images in store/listing/. Run after capture.mjs:
//   node store/compose.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { launch } from './cdp.mjs';

const FRAME = pathToFileURL(resolve('store/frame.html')).href;
const PHONE = [   // [file, mode, headline, subline, image, second image]
  ['01-battle',  'phone', 'Send your troops.\nTake every castle.', 'Drag from building to building to attack', 'raw/battle.png'],
  ['02-upgrade', 'phone', 'Upgrade and outgrow your rivals', 'Houses, towers, barracks and markets', 'raw/river.png'],
  ['03-rivals',  'phone', 'Five rival armies, five play styles', 'Rushers, turtles, expanders and hunters', 'raw/crowded.png'],
  ['04-fog',     'phone', 'Fog, rivers, mud and one-way roads', 'Every map plays differently', 'raw/fog.png'],
  ['05-levels',  'phone', '30 levels. 90 stars.', 'No ads. No tracking. Plays offline.', 'raw/menu.png'],
  ['06-shop',    'phone', 'Earn points, unlock lasting upgrades', 'Plus a new perk after every win', 'raw/shop.png'],
  ['07-editor',  'stack', 'Build your own maps', 'Then play them, and share them with friends', 'raw/editor.png', 'raw/riverbank.png'],
];
mkdirSync('store/listing/phone', { recursive: true });
const page = await launch();
const url = p => FRAME + '?' + new URLSearchParams(p);

await page.size(1080, 1920, 1, false);
for (const [file, mode, h, s, img, img2 = ''] of PHONE) {
  await page.go(url({ mode, h, s, img, img2 }));
  await page.eval(`document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode()))).then(() => true)`);
  writeFileSync(`store/listing/phone/${file}.png`, await page.png());
  console.log('phone', file);
}

await page.size(1024, 500, 1, false);
await page.go(url({ mode: 'feature', img: 'raw/feature.png', s: 'Send your troops. Take every castle.' }));
await page.eval(`document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode()))).then(() => true)`);
writeFileSync('store/listing/feature-graphic.png', await page.png());
console.log('feature-graphic');
await page.close();

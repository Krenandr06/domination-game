// Captures real gameplay for the store listing into store/raw/. Run from the repo root: node store/capture.mjs
// The game runs in headless Chrome as an Android phone; your side is played by the game's own AI and
// fast-forwarded, so every shot is a genuine game state.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { launch } from './cdp.mjs';

const ROOT = pathToFileURL(resolve('.')).href;
const UA = 'Mozilla/5.0 (Linux; Android 15; SM-S721B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';
const only = process.argv[2];
mkdirSync('store/raw', { recursive: true });

const page = await launch();
await page.userAgent(UA);

// a returning player: 14 levels beaten with a mix of stars, some points to spend, a few shop items owned
const SAVE = {
  dom_unlocked: '14', dom_diff: 'normal', dom_sound: '1',
  dom_career: JSON.stringify({ v: 2, points: 265, perk: null, offer: null, owned: { troops: 1, boots: 2, supply: 1 },
    stars: [7, 7, 7, 5, 7, 3, 7, 7, 3, 7, 5, 7, 1, 3] }),
};
async function fresh(url, w, h, scale, mobile = true) {
  await page.size(w, h, scale, mobile);
  await page.go(ROOT + '/index.html');
  await page.eval(`localStorage.clear(); Object.entries(${JSON.stringify(SAVE)}).forEach(([k, v]) => localStorage.setItem(k, v)); true`);
  await page.go(ROOT + '/' + url);
}

/* start level `li`, let both sides play for `secs` game seconds, then freeze the picture */
async function battle(li, secs, extra = '') {
  return page.eval(`(() => {
    Math.random = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(${li + 7});   // same shot every run
    hideMenu(); startLevel(${li});
    G.ai[1] = { t: 0, p: 'balanced' };
    for (let i = 0; i < ${secs} * 20 && !G.over; i++) update(0.05);
    for (let i = 0; i < 600 && !G.over && G.squads.length < 7; i++) update(0.05);   // wait for a busy moment
    delete G.ai[1];
    G.tip = null; G.note = null; sel = [];
    ${extra}
    return { over: G.over, mine: G.nodes.filter(n => n.owner === 1).length, of: G.nodes.length, squads: G.squads.length };
  })()`);
}

const shots = {
  // phone shots: 400 x 600 css at 2.4 = 960 x 1440, the screenshot area of the framed store image
  async battle() { await fresh('index.html', 400, 600, 2.4); return battle(9, 110); },
  async river() {
    await fresh('index.html', 400, 600, 2.4);
    return battle(27, 70, `const n = G.nodes.filter(n => n.owner === 1).sort((a, b) => b.troops - a.troops)[0]; sel = [n]; inspectNode(n);`);
  },
  async crowded() { await fresh('index.html', 400, 600, 2.4); return battle(26, 22); },
  async fog() { await fresh('index.html', 400, 600, 2.4); return battle(13, 50); },
  async menu() { await fresh('index.html', 400, 600, 2.4); return page.eval(`showMenu(); true`); },
  async shop() { await fresh('index.html', 400, 600, 2.4); return page.eval(`showMenu(); setShop(true); true`); },
  async editor() {
    // open a hand-made campaign map in the editor
    await fresh('index.html', 960, 600, 2, false);   // the editor is best in landscape
    await page.eval(`localStorage.setItem('dom_editor_draft', JSON.stringify(LEVELS[22].map)); true`);
    await page.go(ROOT + '/editor.html');
    return true;
  },
  // the menu's pixel-art logo (two castles and their armies), for the feature graphic
  async logo() {
    await fresh('index.html', 400, 600, 2.4);
    const url = await page.eval(`drawLogo(); $('logoArt').toDataURL('image/png')`);
    writeFileSync('store/raw/logo.png', Buffer.from(url.split(',')[1], 'base64'));
    return 'saved';
  },
  // the editor's map being played, shown under the editor shot
  async riverbank() { await fresh('index.html', 960, 600, 2, false); return battle(22, 60); },
  // landscape gameplay behind the feature graphic (1024 x 500, captured at 2x)
  async feature() { await fresh('index.html', 1024, 500, 2, false); return battle(26, 22, `$('hud') && ($('hud').style.visibility = 'hidden'); document.querySelectorAll('#top, .top, #bar, #drawer').forEach(e => e.style.visibility = 'hidden');`); },
};

for (const [name, fn] of Object.entries(shots)) {
  if (only && only !== name) continue;
  const info = await fn();
  await page.sleep(150);
  if (info !== 'saved') writeFileSync(`store/raw/${name}.png`, await page.png());
  console.log(name, JSON.stringify(info));
}
await page.close();

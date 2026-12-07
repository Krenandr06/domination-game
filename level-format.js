"use strict";
/* Custom level file format, shared by the game (index.html) and the level editor (editor.html).

   {
     "format": "domination-level", "v": 1,
     "name": "My Level", "tip": "Shown when the level starts",
     "par": 180,            // seconds for the speed star
     "ai": 0.7,             // enemy skill, 0 (sleepy) .. 1 (sharp); difficulty in the game still applies on top
     "upgrades": true,      // upgrades and supply lines allowed
     "boons": true,         // your shop purchases (extra troops, outposts, ...) apply
     "fog": false, "river": false,
     "buildings": [ { "type": "hub", "x": 110, "y": 310, "owner": "you", "troops": 25, "lvl": 0 }, ... ],
     "roads": [ { "a": 0, "b": 1, "mud": false, "oneway": false }, ... ]   // a / b = building indexes; one-way runs a -> b
   }
   A "junction" is not a building: it is a point where roads meet (T crossings, bends). Troops march straight
   through it whoever they belong to; its owner, troops and level are ignored.
   Map is 1000 x 620. Owners: "neutral", "you", or an enemy personality (each always plays its own color). */
const DomLevel = (() => {
  const W = 1000, H = 620;
  const TYPES = ['hub', 'village', 'fort', 'barracks', 'watch', 'market', 'junction'];
  const OWNERS = ['neutral', 'you', 'rusher', 'turtle', 'expander', 'hunter', 'balanced'];
  const KEY = 'dom_custom_levels', TEST = 'dom_custom_test';
  const num = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const riverX = y => W / 2 + Math.sin(y / 95) * 28;

  /* returns { level, errors, warnings }; `level` is a cleaned copy (null if unusable) */
  function validate(raw) {
    const errors = [], warnings = [];
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { return { level: null, errors: ['Not valid JSON: ' + e.message], warnings }; } }
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.buildings)) return { level: null, errors: ['Not a Domination level (no "buildings" list)'], warnings };
    const L = {
      format: 'domination-level', v: 1,
      name: String(raw.name || 'Custom level').slice(0, 40),
      tip: String(raw.tip || '').slice(0, 200),
      par: Math.round(num(raw.par, 10, 3600, 180)),
      ai: num(raw.ai, 0, 1, 0.7),
      upgrades: raw.upgrades !== false, boons: raw.boons !== false,
      fog: !!raw.fog, river: !!raw.river,
      buildings: [], roads: [],
    };
    const remap = new Map();
    raw.buildings.forEach((b, i) => {
      if (!b || !TYPES.includes(b.type)) { warnings.push(`Building ${i + 1}: unknown type, skipped`); return; }
      const j = b.type === 'junction', owner = !j && OWNERS.includes(b.owner) ? b.owner : 'neutral';
      remap.set(i, L.buildings.length);
      L.buildings.push({ type: b.type, x: Math.round(num(b.x, 15, W - 15, W / 2)), y: Math.round(num(b.y, 15, H - 15, H / 2)),
        owner, troops: j ? 0 : Math.round(num(b.troops, 0, 999, 10)), lvl: j ? 0 : Math.round(num(b.lvl, 0, 3, 0)) });
    });
    const seen = new Set();
    (Array.isArray(raw.roads) ? raw.roads : []).forEach(r => {
      if (!r || !remap.has(r.a) || !remap.has(r.b) || r.a === r.b) return;
      const a = remap.get(r.a), b = remap.get(r.b), k = Math.min(a, b) + ':' + Math.max(a, b);
      if (seen.has(k)) return; seen.add(k);
      L.roads.push({ a, b, mud: !!r.mud, oneway: !!r.oneway });
    });
    const B = L.buildings;
    if (!B.some(b => b.owner === 'you')) errors.push('You need at least one building of your own (owner "You")');
    if (!B.some(b => OWNERS.indexOf(b.owner) > 1)) errors.push('Add at least one enemy building');
    if (B.filter(b => b.type !== 'junction').length > 60) errors.push('Too many buildings (max 60)');
    if (B.filter(b => b.type === 'junction').length > 120) errors.push('Too many road junctions (max 120)');
    const deg = B.map(() => 0); L.roads.forEach(r => { deg[r.a]++; deg[r.b]++; });
    if (B.some((b, i) => b.type === 'junction' && deg[i] < 2)) warnings.push('A road junction leads nowhere (it needs at least 2 roads)');
    if (B.length > 1) {
      const adj = B.map(() => []), radj = B.map(() => []);
      L.roads.forEach(r => { adj[r.a].push(r.b); radj[r.b].push(r.a); if (!r.oneway) { adj[r.b].push(r.a); radj[r.a].push(r.b); } });
      const reach = g => { const s = new Set([0]), q = [0]; while (q.length) for (const m of g[q.pop()]) if (!s.has(m)) { s.add(m); q.push(m); } return s.size; };
      if (reach(adj.map((a, i) => a.concat(radj[i]))) < B.length) warnings.push('Some buildings are not connected to the rest by any road');
      else if (reach(adj) < B.length || reach(radj) < B.length) warnings.push('One-way roads leave some buildings impossible to reach or leave');
    }
    return { level: errors.length ? null : L, errors, warnings, draft: L };
  }

  const list = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const store = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } };
  /* save under its name, replacing a level with the same name */
  function put(L) { const a = list().filter(o => o.name !== L.name); a.unshift(L); return store(a); }
  function remove(name) { store(list().filter(o => o.name !== name)); }
  /* the Android app (Capacitor) can't download files, so there it writes a temp file and opens the share sheet */
  const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  function download(L) {
    const text = JSON.stringify(L, null, 1);
    const file = (L.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'level') + '.domlevel.json';
    if (NATIVE) {
      const { Filesystem, Share } = Capacitor.Plugins;
      return Filesystem.writeFile({ path: file, data: text, directory: 'CACHE', encoding: 'utf8' })
        .then(r => Share.share({ title: L.name, files: [r.uri] }))
        .catch(e => { if (!/cancel/i.test(e && e.message)) alert('Could not share the level: ' + (e && e.message || e)); });
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = file;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  /* opens a file picker; calls back with the file's text */
  function pick(cb) {
    const i = document.createElement('input');
    i.type = 'file'; if (!NATIVE) i.accept = '.json,application/json';   // Android often labels shared .json files as plain text or binary
    i.onchange = () => { const f = i.files[0]; if (f) f.text().then(cb); };
    i.click();
  }
  return { W, H, TYPES, OWNERS, KEY, TEST, NATIVE, validate, list, put, remove, download, pick, riverX };
})();

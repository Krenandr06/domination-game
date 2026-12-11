// Offline support. The page itself is fetched fresh whenever there's a connection (so updates show up
// right away) and falls back to the cached copy offline; icons and the manifest are served from cache.
const CACHE = 'domination-v21';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'editor.html', 'level-format.js', 'fonts/nunito-latin.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const page = e.request.mode === 'navigate' || e.request.url.endsWith('.html');
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request);
    const net = fetch(e.request, page ? { cache: 'no-store' } : undefined)
      .then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return page ? net.then(r => r || hit) : hit || net;
  }));
});

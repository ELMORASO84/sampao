// SAMPAO · calculadora de mezclas: guarda la app para usarla sin internet.
// SUBIR VERSION EN CADA PUBLICACIÓN. Solo borra cachés "sampao-v*" (movilidad tiene las suyas).
const VERSION = 'sampao-v2026-12-19a';
const CORE = ['./', 'index.html', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-64.png',
  'fonts/Barlow-400.woff2', 'fonts/Barlow-600.woff2', 'fonts/Barlow-700.woff2',
  'fonts/BarlowCondensed-600.woff2', 'fonts/BarlowCondensed-700.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('sampao-v') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Solo archivos de esta app: las subcarpetas (ej. movilidad/) tienen su propio service worker.
  const rel = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (rel.includes('/') && !rel.startsWith('fonts/')) return;
  const fresh = rel === '' || rel === 'index.html' || rel === 'manifest.webmanifest';
  if (req.mode === 'navigate' && !fresh) return;
  if (fresh) {
    const key = req.mode === 'navigate' ? 'index.html' : req;
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try { const r = await fetch(req); if (r.ok) cache.put(key, r.clone()); return r; }
      catch (err) { return (await cache.match(key, {ignoreSearch: true})) || Response.error(); }
    })());
  } else {
    e.respondWith(caches.match(req, {ignoreSearch: true}).then(r => r || fetch(req).then(res => {
      if (res.ok) { const c = res.clone(); caches.open(VERSION).then(x => x.put(req, c)); }
      return res;
    })));
  }
});

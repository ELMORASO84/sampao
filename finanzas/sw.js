// SAMPAO FINANZAS - service worker: uso sin conexión
const VERSION = 'finanzas-2026-12-17f';   // SUBIR EN CADA PUBLICACIÓN
const CORE = ['./', 'index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-64.png',
  'fonts/Barlow-400.woff2', 'fonts/Barlow-600.woff2', 'fonts/Barlow-700.woff2', 'fonts/BarlowCondensed-700.woff2', 'fonts/BarlowCondensed-800.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('finanzas-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Página y manifiesto: primero internet, si no hay, la copia. Íconos y fuentes: primero la copia.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = req.mode === 'navigate' || /\/(index\.html|manifest\.webmanifest)?$/.test(url.pathname);
  if (fresh) {
    const key = req.mode === 'navigate' ? 'index.html' : req;
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try { const r = await fetch(req); if (r.ok) cache.put(key, r.clone()); return r; }
      catch (err) { return (await cache.match(key, {ignoreSearch: true})) || Response.error(); }
    })());
  } else {
    e.respondWith(caches.match(req, {ignoreSearch: true}).then(r => r || fetch(req).then(res => {
      if (res.ok) caches.open(VERSION).then(c => c.put(req, res.clone()));
      return res;
    })));
  }
});

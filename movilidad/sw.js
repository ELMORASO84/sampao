// SAMPAO MOVILIDAD - service worker: uso sin conexión y avisos con la app cerrada (Android)
const VERSION = 'movilidad-2026-12-16b';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'reglas.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-64.png',
  'fonts/Barlow-400.woff2', 'fonts/Barlow-500.woff2', 'fonts/Barlow-600.woff2', 'fonts/Barlow-700.woff2',
  'fonts/BarlowCondensed-600.woff2', 'fonts/BarlowCondensed-700.woff2', 'fonts/BarlowCondensed-800.woff2'];
const Q = new URL('__avisos', self.registration.scope).href;
const S = new URL('__avisos-mostrados', self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('movilidad-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Página y reglas: primero internet (para tener lo último), si no hay, la copia guardada.
// Íconos y fuentes: primero la copia guardada.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.href === Q || url.href === S) return;
  const fresh = req.mode === 'navigate' || /\/(index\.html|reglas\.json|manifest\.webmanifest)?$/.test(url.pathname) || url.pathname.endsWith('reglas.json');
  if (fresh) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const r = await fetch(req);
        if (r.ok) cache.put(req.mode === 'navigate' ? 'index.html' : url.pathname.endsWith('reglas.json') ? 'reglas.json' : req, r.clone());
        return r;
      } catch (err) {
        return (await cache.match(req.mode === 'navigate' ? 'index.html' : url.pathname.endsWith('reglas.json') ? 'reglas.json' : req, {ignoreSearch: true})) || Response.error();
      }
    })());
  } else {
    e.respondWith(caches.match(req, {ignoreSearch: true}).then(r => r || fetch(req).then(res => {
      if (res.ok) caches.open(VERSION).then(c => c.put(req, res.clone()));
      return res;
    })));
  }
});

// Avisos con la app cerrada: Chrome en Android despierta este código algunas veces al día (periodic background sync)
async function fireDue() {
  const c = await caches.open('pyp-avisos');
  const r = await c.match(Q); if (!r) return;
  const {q} = await r.json();
  const s = await c.match(S), shown = s ? await s.json() : [], now = Date.now();
  const due = q.filter(x => x.at <= now && now < x.until && !shown.includes(x.id));
  for (const x of due) await self.registration.showNotification(x.title, {body: x.body, tag: x.id, icon: 'icons/icon-192.png', badge: 'icons/favicon-64.png', data: {url: './#avisos'}});
  if (due.length) await c.put(S, new Response(JSON.stringify(shown.concat(due.map(x => x.id)).slice(-300))));
}
async function refreshRules() {
  try {
    const r = await fetch('reglas.json', {cache: 'no-cache'});
    if (!r.ok) return;
    const c = await caches.open(VERSION), old = await c.match('reglas.json');
    const txt = await r.clone().text(), oldTxt = old ? await old.text() : '';
    await c.put('reglas.json', r);
    if (txt !== oldTxt) (await self.clients.matchAll()).forEach(cl => cl.postMessage('reglas-nuevas'));
  } catch (e) {}
}
self.addEventListener('periodicsync', e => {
  if (e.tag === 'pyp-avisos') e.waitUntil(Promise.all([fireDue(), refreshRules()]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    for (const cl of list) if ('focus' in cl) { cl.navigate && cl.navigate(target).catch(() => {}); return cl.focus(); }
    return self.clients.openWindow(target);
  }));
});

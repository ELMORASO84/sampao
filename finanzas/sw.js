// La app se mudó a https://elmoraso84.github.io/finanzas/ : este service worker borra lo viejo y se retira.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('finanzas-')).map(k => caches.delete(k)));
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({type: 'window'})) c.navigate('https://elmoraso84.github.io/finanzas/').catch(() => {});
  })());
});

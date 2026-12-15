// Offline support for the installed app.
// App files: show the saved copy at once and refresh it in the background.
// The locked library (vault/*.bin) and pages: try the network first, fall back to the saved copy offline.
// Everything saved here is the same encrypted data the server sends; nothing is stored unlocked.
const CACHE = 'mma-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = url.pathname.includes('/vault/') || req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (fresh) {
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        return (await cache.match(req)) || (req.mode === 'navigate' ? await cache.match('./') : undefined) || Response.error();
      }
    }
    const saved = await cache.match(req);
    const update = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    return saved || (await update) || Response.error();
  })());
});

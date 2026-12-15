// Ossatura service worker — network-first, cache come riserva offline.
const CACHE = 'concept3d-v4';
const ASSETS = ['./', './index.html', './manifest.json', './vendor/three.module.min.js', './vendor/jsm/exporters/GLTFExporter.js', './vendor/jsm/math/ConvexHull.js', './vendor/jsm/controls/TransformControls.js',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

// Safari rifiuta risposte "redirected" servite dal SW: ricostruiscile pulite.
async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async u => {
      try { const r = await fetch(u, { cache: 'reload' }); if (r.ok) await c.put(u, await clean(r)); } catch (_) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const nav = req.mode === 'navigate';
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
      const res = await clean(await fetch(req, { signal: ctl.signal, cache: 'no-cache' }));
      clearTimeout(t);
      if (res.ok) c.put(nav ? './index.html' : req, res.clone());
      return res;
    } catch (_) {
      const hit = await c.match(nav ? './index.html' : req, { ignoreSearch: true });
      if (hit) return hit;
      return new Response('Offline: risorsa non in cache', { status: 504 });
    }
  })());
});

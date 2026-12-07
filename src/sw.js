/* Genesis RPG Offline Service Worker for QR Tabletop Aids (/play, /uplink) */
const CACHE_NAME = 'genesis-qr-offline-v1';
const PRECACHE_URLS = ['/play/', '/uplink/', '/favicon.ico'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isQrAid =
    url.pathname === '/play' ||
    url.pathname === '/play/' ||
    url.pathname === '/uplink' ||
    url.pathname === '/uplink/';

  if (isQrAid) {
    // Stale-while-revalidate: instant offline boot + silent background refresh
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (res && res.ok) cache.put(req, res.clone());
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
  }
});

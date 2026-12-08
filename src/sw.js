/* Genesis RPG Offline Service Worker — QR Tabletop Aids + Visited Rulebook Pages */
const CACHE_NAME = 'genesis-offline-v2';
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

  const p = url.pathname;
  const isQrAid = p === '/play' || p === '/play/' || p === '/uplink' || p === '/uplink/';
  const isRulebookPage =
    p.startsWith('/regulum/') ||
    p.startsWith('/centia/') ||
    p.startsWith('/universum/') ||
    p.startsWith('/css/') ||
    p.startsWith('/js/');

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
    return;
  }

  if (isRulebookPage) {
    // Network-first with offline cache fallback for visited rulebook pages & portal assets
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
});

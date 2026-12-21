const CACHE_PREFIX = 'buku-tabungan-ule-cell-';
let ACTIVE_VERSION = 'v2.6.1';

async function getVersionFromNetwork() {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.version ? String(data.version).trim() : null;
  } catch (e) {
    return null;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const urlVer = new URL(self.location.href).searchParams.get('v');
      const netVer = await getVersionFromNetwork();
      ACTIVE_VERSION = (netVer || urlVer || ACTIVE_VERSION).trim();

      const cache = await caches.open(`${CACHE_PREFIX}${ACTIVE_VERSION}`);
      await cache.addAll([
        './',
        './index.html',
        './icon-192.png',
        './icon-512.png'
      ]).catch(() => {});

      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const currentCache = `${CACHE_PREFIX}${ACTIVE_VERSION}`;
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== currentCache)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();

      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => {
        client.postMessage({ type: 'SW_VERSION', version: ACTIVE_VERSION });
      });
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SET_VERSION' && event.data.version) {
    ACTIVE_VERSION = String(event.data.version).trim();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Jangan pernah cache version.json agar pengecekan versi selalu fresh
  if (url.pathname.endsWith('version.json')) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Untuk index.html / navigasi halaman: network-first biar update cepat masuk
  if (req.mode === 'navigate' || url.pathname.endsWith('index.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(`${CACHE_PREFIX}${ACTIVE_VERSION}`).then((cache) => {
            cache.put(req, copy).catch(() => {});
          });
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Aset statis lain: cache-first dengan fallback network
  event.respondWith(
    caches.match(req).then((cached) => {
      return (
        cached ||
        fetch(req).then((res) => {
          if (res && res.status === 200 && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(`${CACHE_PREFIX}${ACTIVE_VERSION}`).then((cache) => {
              cache.put(req, copy).catch(() => {});
            });
          }
          return res;
        })
      );
    })
  );
});

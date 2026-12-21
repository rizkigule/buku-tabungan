const urlParams = new URL(self.location.href).searchParams;
let APP_VERSION = urlParams.get('v') || 'v1.0.2';
const CACHE_NAME = `butab-ulecell-${APP_VERSION}`;
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './version.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('butab-ulecell-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(async () => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clients) {
        client.postMessage({ type: 'SW_VERSION', version: APP_VERSION });
      }
    })
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SET_VERSION' && event.data.version) {
    APP_VERSION = event.data.version;
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Jangan cache request POST, version.json, atau API Google Apps Script
  if (
    req.method !== 'GET' ||
    req.url.includes('version.json') ||
    req.url.includes('script.google.com') ||
    req.url.includes('script.googleusercontent.com')
  ) {
    return;
  }
  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  );
});

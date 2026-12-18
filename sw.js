
const CACHE_PREFIX = 'siul-pku-';
const CACHE_NAME = 'siul-pku-v4';

const STATIC_ASSETS = [
  './',
  './index.html',
  './home.html',
  './manifest.json'
];

// INSTALL
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.allSettled(
        STATIC_ASSETS.map(async url => {
          const response = await fetch(url, { cache: 'reload' });

          if (response.ok) {
            await cache.put(url, response);
          }
        })
      );
    })
  );

  self.skipWaiting();
});

// ACTIVATE
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith(CACHE_PREFIX) &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// FETCH
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Jangan cache API Supabase
  if (url.hostname.endsWith('supabase.co')) {
    return;
  }

  // Navigasi HTML: NETWORK FIRST
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok && response.type === 'basic') {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;

        } catch (error) {
          const cached = await caches.match(request);

          if (cached) return cached;

          const fallback = await caches.match('./index.html');

          if (fallback) return fallback;

          return new Response('Website sedang offline.', {
            status: 503,
            headers: {
              'Content-Type': 'text/plain'
            }
          });
        }
      })()
    );

    return;
  }

  // Aset satu origin: CACHE FIRST
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);

        if (cached) return cached;

        try {
          const response = await fetch(request);

          if (response.ok && response.type === 'basic') {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;

        } catch (error) {
          return new Response('Resource tidak tersedia.', {
            status: 503
          });
        }
      })()
    );
  }
});

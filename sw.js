const CACHE_NAME = 'siul-pku-v3';
const STATIC_ASSETS = [
  './',
  './index.html',
  './home.html',
  './manifest.json',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css',
  'https://cdn.jsdelivr.net/npm/tom-select@2.2.2/dist/css/tom-select.bootstrap5.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/tom-select@2.2.2/dist/js/tom-select.complete.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  'https://i.imgur.com/ghmC9XV.png'
];

// 1. Install Service Worker & Cache Aset Statis
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache:', CACHE_NAME);
        return Promise.all(
          STATIC_ASSETS.map(url =>
            cache.add(url).catch(err => {
              console.warn('Gagal cache:', url, err);
            })
          )
        );
      })
  );
});

// 2. Hapus Cache Lama saat Update
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Menghapus cache lama:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// 3. Fetch Strategy
self.addEventListener('fetch', event => {
  const request = event.request;

  // Hanya tangani GET; biarkan POST/PUT/PATCH/DELETE melalui ke jaringan
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Supabase API: network-first, fallback cache
  if (url.hostname.includes('supabase.co')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.status === 200) {
            const cloned = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, cloned));
          }
          return response;
        })
        .catch(() => caches.match(request) || new Response('Offline', { status: 503 }))
    );
    return;
  }

  // Aset statis & navigasi: cache-first, fallback jaringan
  event.respondWith(
    caches.match(request)
      .then(cached => {
        if (cached) return cached;
        return fetch(request)
          .then(response => {
            if (response && response.status === 200 && response.type === 'basic') {
              const cloned = response.clone();
              caches.open(CACHE_NAME).then(cache => cache.put(request, cloned));
            }
            return response;
          })
          .catch(() => {
            // Offline: navigasi HTML fallback ke index.html
            if (request.mode === 'navigate') {
              return caches.match('./index.html') || new Response('Offline', { status: 503 });
            }
            return new Response('Not available offline', { status: 503 });
          });
      })
  );
});

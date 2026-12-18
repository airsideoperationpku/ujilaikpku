
const CACHE_NAME = 'siul-pku-v4';
const CACHE_PREFIX = 'siul-pku-';

const STATIC_ASSETS = [
  './',
  './index.html',
  './home.html',
  './manifest.json'
];

// INSTALL
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await Promise.all(
        STATIC_ASSETS.map(async (url) => {
          try {
            const response = await fetch(url, {
              cache: 'reload'
            });

            if (response.ok) {
              await cache.put(url, response);
            }
          } catch (error) {
            console.warn('Gagal menyimpan cache:', url, error);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

// ACTIVATE
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames.map(async (cacheName) => {
          // Hanya hapus cache milik SIUL PKU
          if (
            cacheName.startsWith(CACHE_PREFIX) &&
            cacheName !== CACHE_NAME
          ) {
            await caches.delete(cacheName);
          }
        })
      );

      await self.clients.claim();
    })()
  );
});

// FETCH
self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Hanya tangani request GET
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Jangan cache API Supabase.
  // Biarkan autentikasi dan data selalu melalui jaringan.
  if (url.hostname.endsWith('.supabase.co')) {
    return;
  }

  // Jangan intersep CDN atau domain eksternal.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Jangan intersep request selain halaman dan aset.
  if (
    request.destination === 'document' ||
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'image' ||
    request.destination === 'font'
  ) {
    event.respondWith(handleRequest(request));
  }
});

// NETWORK FIRST
async function handleRequest(request) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const response = await fetch(request);

    // Simpan hanya respons sukses dari origin sendiri
    if (
      response &&
      response.ok &&
      response.type === 'basic' &&
      request.method === 'GET'
    ) {
      await cache.put(request, response.clone());
    }

    return response;

  } catch (error) {
    console.warn('Jaringan tidak tersedia:', error);

    // Cari salinan di cache
    const cachedResponse = await cache.match(request);

    if (cachedResponse) {
      return cachedResponse;
    }

    // Fallback offline untuk navigasi
    if (request.mode === 'navigate') {
      const offlinePage = await cache.match('./index.html');

      if (offlinePage) {
        return offlinePage;
      }

      return new Response(
        'SIUL PKU sedang tidak dapat diakses. Periksa koneksi internet Anda.',
        {
          status: 503,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8'
          }
        }
      );
    }

    return new Response('Aset tidak tersedia saat offline.', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8'
      }
    });
  }
}

importScripts('./version.js');

const CACHE_PREFIX = 'trama-ops-';
const CACHE_VERSION = `${CACHE_PREFIX}v${self.TRAMA_VERSION}`;

const ESSENTIAL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './version.js',
  './styles.css',
  './responsive.css',
  './validation.js',
  './database.js',
  './ui.js',
  './dashboard.js',
  './projects.js',
  './clients.js',
  './workflow.js',
  './tasks.js',
  './pending.js',
  './audit.js',
  './deliveries.js',
  './indicators.js',
  './backup.js',
  './app.js',
  './icon.svg',
  './icon-192.png'
];

const OPTIONAL_ASSETS = [
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);

    // Recursos essenciais: qualquer falha aborta a instalação sem remover o cache anterior
    try {
      await Promise.all(
        ESSENTIAL_ASSETS.map(async (asset) => {
          const response = await fetch(asset, { cache: 'reload' });
          if (!response || !response.ok) {
            throw new Error(`Recurso essencial indisponível (${response ? response.status : 'sem resposta'}): ${asset}`);
          }
          await cache.put(asset, response);
        })
      );
    } catch (err) {
      await caches.delete(CACHE_VERSION);
      throw err;
    }

    // Recursos opcionais: falha não impede a instalação
    await Promise.allSettled(
      OPTIONAL_ASSETS.map(async (asset) => {
        try {
          const response = await fetch(asset, { cache: 'reload' });
          if (response && response.ok) {
            await cache.put(asset, response);
          }
        } catch (err) {
          console.warn(`[SW] Recurso opcional não armazenado: ${asset}`, err);
        }
      })
    );
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION)
          .map((oldKey) => caches.delete(oldKey))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('./index.html', copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const fallback = await caches.match('./index.html');
          return fallback || new Response('Aplicação offline indisponível no cache.', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

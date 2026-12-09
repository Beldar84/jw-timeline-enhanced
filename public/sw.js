// JW Timeline — Service Worker
//
// Cachés:
//   jw-app-vN      Estructura de la app (HTML, JS/CSS con hash, fuentes, iconos).
//                  Se renueva al subir APP_VERSION.
//   jw-images-vN   Imágenes del mazo base (cache-first). Sube IMAGES_VERSION si
//                  cambias el dibujo de una carta sin cambiar su nombre de archivo.
//   jw-dlc-<pack>  Paquetes DLC descargados por el jugador. Los gestiona la app
//                  (services/dlcService.ts) y el SW nunca los borra.

const APP_VERSION = 11;
const IMAGES_VERSION = 1;
const APP_CACHE = `jw-app-v${APP_VERSION}`;
const IMAGES_CACHE = `jw-images-v${IMAGES_VERSION}`;
const DLC_CACHE_PREFIX = 'jw-dlc-';

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/images/logo.webp',
  '/images/card-back.webp',
  '/fonts/cinzel.woff2',
  '/fonts/garamond.woff2',
  '/fonts/garamond-italic.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_CACHE).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(
      names
        .filter((name) => name !== APP_CACHE && name !== IMAGES_CACHE && !name.startsWith(DLC_CACHE_PREFIX))
        .map((name) => caches.delete(name))
    )).then(() => self.clients.claim())
  );
});

function cacheFirst(request, cacheName) {
  return caches.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      if (response.ok && cacheName) {
        const copy = response.clone();
        caches.open(cacheName).then((cache) => cache.put(request, copy));
      }
      return response;
    });
  });
}

function networkFirst(request, cacheName, fallbackUrl) {
  return fetch(request)
    .then((response) => {
      if (response.ok && cacheName) {
        const copy = response.clone();
        caches.open(cacheName).then((cache) => cache.put(request, copy));
      }
      return response;
    })
    .catch(() => caches.match(request).then((cached) => cached || (fallbackUrl ? caches.match(fallbackUrl) : undefined)));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Nunca interceptar peticiones de otros orígenes (Firestore, Auth...): cachear
  // sus respuestas en streaming rompe el multijugador en algunos dispositivos.
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;

  // DLC: el catálogo siempre se consulta en red; lo descargado se sirve desde
  // su caché (jw-dlc-*) y, si no está descargado, directamente de la red.
  if (path.startsWith('/dlc/')) {
    if (path === '/dlc/index.json') {
      event.respondWith(networkFirst(request, null));
    } else {
      event.respondWith(cacheFirst(request, null));
    }
    return;
  }

  if (path.startsWith('/images/')) {
    event.respondWith(cacheFirst(request, IMAGES_CACHE));
    return;
  }

  if (path.startsWith('/assets/') || path.startsWith('/fonts/')) {
    event.respondWith(cacheFirst(request, APP_CACHE));
    return;
  }

  if (request.mode === 'navigate' || path === '/' || path.endsWith('.html')) {
    event.respondWith(networkFirst(request, APP_CACHE, '/index.html'));
    return;
  }

  event.respondWith(networkFirst(request, APP_CACHE));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

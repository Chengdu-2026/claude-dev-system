// Service Worker — macht die App offline-fähig.
//
// Strategie:
//  - App-Shell (eigene Dateien): cache-first, damit sie ohne Netz startet.
//  - Tesseract vom CDN (jsdelivr/unpkg + traineddata): zur Laufzeit cachen (cache-first),
//    da die Dateien groß und versioniert/immutable sind. Beim ersten OCR wird Netz gebraucht,
//    danach liegt alles im Cache.

const CACHE = 'kmbuch-v1';

const SHELL = [
  './',
  './index.html',
  './app.js',
  './manifest.webmanifest',
  './icon.svg',
  './lib/plausibility.js',
  './lib/reconstruct.js',
  './lib/ocr-parse.js',
];

// Fremd-Hosts, deren GET-Antworten wir zur Laufzeit cachen dürfen (Tesseract-Assets).
const CACHEABLE_HOSTS = ['cdn.jsdelivr.net', 'unpkg.com', 'tessdata.projectnaptha.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const cacheableCdn = CACHEABLE_HOSTS.includes(url.hostname);
  if (!sameOrigin && !cacheableCdn) return; // fremde Requests unangetastet lassen

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((resp) => {
        // Nur brauchbare Antworten cachen (opaque CDN-Antworten sind ok für cache-first).
        if (resp && (resp.ok || resp.type === 'opaque')) {
          const copy = resp.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        }
        return resp;
      }).catch(() => hit); // offline & nicht im Cache → bleibt undefined
    }),
  );
});

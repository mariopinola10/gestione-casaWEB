// Service worker: cache dell'app per uso offline.
// Aumenta CACHE quando pubblichi una nuova versione.
const CACHE = 'casa-v1.16.2';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './assistant.js',
  './seeds.js',
  './extra.js',
  './manifest.webmanifest',
  './data/seed.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Le chiamate a GitHub API non passano dalla cache.
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  // Network-first per avere sempre l'ultima versione, fallback alla cache offline.
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});

// Tocco su una notifica: apre l'app sulla pagina notifiche
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './#/notifiche';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if ('focus' in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});

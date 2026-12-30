// Bump the version number whenever any file changes, so devices pick up the new version.
const CACHE = 'apex-v50';
const FILES = [
  './', 'index.html', 'physics.js', 'scene.js', 'archer.js', 'app.js', 'tools.js', 'tuning.js', 'arrow.js', 'scoring.js', 'drawlen.js', 'gdrive.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache first, fall back to the network. Same-origin requests only.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});

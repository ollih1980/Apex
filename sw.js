// Bump the version number whenever any file changes, so devices pick up the new version.
const CACHE = 'apex-v87';
const FILES = [
  './', 'index.html', 'privacy.html', 'feedback.html', 'manifest.webmanifest',
  'js/core/i18n.js', 'js/core/physics.js', 'js/core/app.js',
  'js/scene/scene.js', 'js/scene/archer.js',
  'js/tools/tools.js', 'js/tools/tuning.js', 'js/tools/arrow.js', 'js/tools/scoring.js', 'js/tools/drawlen.js',
  'js/services/gdrive.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first (bypassing the HTTP cache), fall back to the cache when offline. Same-origin requests only.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

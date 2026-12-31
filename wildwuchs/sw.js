/* Wildwuchs – Service Worker. Alles kommt aus dem Cache, immer als kompletter Satz einer Version.
   Bei JEDER Änderung am Spiel VERSION erhöhen, sonst bekommt niemand das Update. Es gilt ab dem nächsten Start.
   Neue Dateien zusätzlich in SHELL eintragen. */
const PREFIX = 'wildwuchs-', VERSION = PREFIX + 'v4';
const SHELL = [
  './', './index.html', './css/game.css', './manifest.webmanifest',
  './js/game.js', './js/core.js', './js/bots.js', './js/render.js', './js/creatures.js', './js/plants.js', './js/sound.js', './js/storage.js',
  './fonts/almendra-700.woff2', './fonts/alegreya-sans-500.woff2', './fonts/alegreya-sans-800.woff2',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Andere Apps unter derselben Adresse haben eigene Caches, die bleiben stehen
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION), stored = await cache.match(req, { ignoreSearch: true });
    if (stored) return stored;
    try { return await fetch(req); } catch (err) {
      const page = req.mode === 'navigate' && await cache.match('./index.html');
      if (page) return page;
      throw err;
    }
  })());
});

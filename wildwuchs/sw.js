/* Wildwuchs – Service Worker. Erst Netz (höchstens 3 Sekunden), sonst aus dem Cache.
   Bei neuen Dateien: in SHELL eintragen und VERSION erhöhen. */
const PREFIX = 'wildwuchs-', VERSION = PREFIX + 'v1';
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
    const cache = await caches.open(VERSION);
    const stored = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
    const net = fetch(req).then(res => { if (res.ok && !new URL(req.url).search) cache.put(req, res.clone()).catch(() => {}); return res; });
    if (!stored) return net;
    net.catch(() => {});
    return Promise.race([net.then(res => (res.ok ? res : stored), () => stored), new Promise(done => setTimeout(done, 3000, stored))]);
  })());
});

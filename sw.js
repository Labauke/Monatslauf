/* Monatslauf – Service Worker.
   App-Dateien: erst Netz, bei fehlender Verbindung aus dem Cache.
   Schriften und Bibliotheken von fremden Servern: aus dem Cache, im Hintergrund aktualisiert.
   Supabase-Anfragen laufen immer direkt übers Netz. */
const VERSION = 'monatslauf-v15';
const GAME = new URL('./wildwuchs/', self.registration.scope);
const SHELL = [
  './', './index.html', './css/app.css',
  './js/config.js', './js/figure.js', './js/store.js', './js/app.js',
  './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('monatslauf-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.includes('/rest/v1/')) return; // Supabase

  if (url.origin === location.origin) {
    // Wildwuchs ist ein eigenes Spiel mit eigenem Service Worker
    if (req.mode === 'navigate' && url.pathname + '/' === GAME.pathname) { e.respondWith(Response.redirect(GAME.href + url.search, 302)); return; }
    if (url.pathname.startsWith(GAME.pathname)) return;
    e.respondWith(
      fetch(req)
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })
        .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }).catch(() => cached);
      return cached || net;
    })
  );
});

// Push-Nachrichten (verschickt von der Supabase Edge Function „push“)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Monatslauf', {
    body: d.body || '', tag: d.tag, renotify: !!d.tag, icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope) && !c.url.startsWith(GAME.href));
    return open ? open.focus() : self.clients.openWindow(new URL(e.notification.data?.url || './', self.registration.scope).href);
  }));
});

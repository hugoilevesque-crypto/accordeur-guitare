// Hors ligne. Fichiers de l'application : réseau d'abord (mises à jour immédiates), copie en cache sinon.
// Polices Google : cache d'abord.
const CACHE = 'abysse-v14';
const BASE = ['./', './index.html', './transport.js', './accords.js', './riffs.js', './journal.js', './jam.js', './seance.js', './partage.js',
              './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const memeSite = url.origin === self.location.origin;

  if (memeSite){
    e.respondWith(
      fetch(req).then(r => {
        if (r.ok){ const copie = r.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, copie)); }
        return r;
      }).catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req).then(r => r || caches.match(req, {ignoreSearch: true})))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(enCache => enCache || fetch(req).then(r => {
      if (r.ok || r.type === 'opaque'){ const copie = r.clone(); caches.open(CACHE).then(c => c.put(req, copie)); }
      return r;
    }))
  );
});

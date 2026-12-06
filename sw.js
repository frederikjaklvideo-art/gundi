/* Gundi – Offline-Fähigkeit. Erst Netz, bei Funkloch aus dem Speicher. */
const CACHE = 'gundi-v58';
const SHELL = ['./', './index.html', './app.css?v=58', './store.js?v=58', './install.js?v=58', './icons.js?v=58', './app.js?v=58', './storyboard.js?v=58', './features.js?v=58', './viewfinder.js?v=58', './team.js?v=58', './profil.js?v=58', './sync.js?v=58', './publish.js?v=58', './extras.js?v=58', './ux.js?v=58', './access.js?v=58', './coach.js?v=58', './meister.js?v=58', './vorschau.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png',
  './setplan/index.html', './setplan/style.css?v=58', './setplan/model.js', './setplan/light.js', './setplan/render.js', './setplan/ui.js', './setplan/mobile.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const same = new URL(req.url).origin === location.origin;
  if (!same && !req.url.includes('fonts.g')) return; // Supabase & Co. direkt ans Netz
  // Eigene Dateien immer beim Server nachfragen (umgeht den Browser-Zwischenspeicher), offline aus dem Speicher
  e.respondWith(fetch(req, same ? { cache: 'no-cache' } : {}).then(res => {
    if (res.ok && (new URL(req.url).origin === location.origin || req.url.includes('fonts.g'))) {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
});

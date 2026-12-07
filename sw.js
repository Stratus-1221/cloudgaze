// cloudgaze offline support: the page always tries the internet first so updates show right away,
// and falls back to the last saved copy when you're offline.
const CACHE = 'cloudgaze-v1';
const CORE = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
const netFirst = (req, fallback) => fetch(req).then(r => put(req, r)).catch(() => caches.match(req).then(r => r || (fallback && caches.match(fallback))));
const cacheFirst = req => caches.match(req).then(r => r || fetch(req).then(res => put(req, res)));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (req.mode === 'navigate') e.respondWith(netFirst(req, './'));
    else e.respondWith(netFirst(req));
    return;
  }
  // sign-in code, fonts and the music player never change at the same address, so keep a copy
  if (u.hostname === 'www.gstatic.com' || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirst(req)); return; }
  // weather: fresh when online, the last forecast when offline
  if (u.hostname === 'api.open-meteo.com' || u.hostname === 'api.weather.gov') { e.respondWith(netFirst(req)); return; }
  // everything else (sync, Spotify, search) goes straight to the internet
});

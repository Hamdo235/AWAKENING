// Cache hors connexion (PWA) : la première visite télécharge tout, ensuite le jeu marche sans réseau.
const CACHE = 'awakening-v1';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-180.png', './vendor/three.min.js',
  './js/core.js', './js/data.js', './js/character.js', './js/hero.js', './js/fx.js', './js/world.js', './js/audio.js', './js/input.js',
  './js/actors.js', './js/player.js', './js/powers.js', './js/game.js', './js/ui.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok && new URL(e.request.url).origin === location.origin) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return res; }).catch(() => r)));
});

'use strict';
/* Garde l'appli (jamais les patients) en mémoire pour qu'elle s'ouvre sans réseau. */
const VERSION = '1.1.0';
const CACHE = `tournee-${VERSION}`;
const FICHIERS = ['./', 'index.html', 'style.css', 'coeur.js', 'exemple.js', 'app.js', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Uniquement nos anciens caches : d'autres applis peuvent partager la même adresse web.
  e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('tournee-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('index.html'))) || fetch(e.request)));
});

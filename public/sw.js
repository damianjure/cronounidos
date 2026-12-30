// Scope comes from the registered script URL, never from a separate runtime flag.
const SCOPE = new URL('./', self.location.href);
const PREFIX = `chrono-public-shell:${SCOPE.pathname === '/' ? 'root' : 'crono'}:`;
const CACHE = `${PREFIX}v11`;
const path = value => `${SCOPE.pathname}${value}`;
const SHELL = ['offline.html', 'offline.css', 'offline-reader.js', 'icons/icon-192.png', 'icons/icon-512.png'].map(path);
const owned = key => key.startsWith(PREFIX) || (SCOPE.pathname === '/' && /^chrono-public-shell-v[12]$/.test(key));
self.addEventListener('install', event => {
 event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
 self.skipWaiting();
});
self.addEventListener('activate', event => {
 event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => owned(key) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
 // A new session (or an anonymous visit) after LOGOUT: put back any missing shell file.
 if (event.data === 'ENSURE_SHELL') event.waitUntil(caches.open(CACHE).then(async cache => {
  const missing = [];
  for (const file of SHELL) if (!(await cache.match(file))) missing.push(file);
  if (missing.length) await cache.addAll(missing);
 }).catch(() => {}));
 if (event.data === 'LOGOUT') event.waitUntil(Promise.all([
  caches.keys().then(keys => Promise.all(keys.filter(owned).map(key => caches.delete(key)))),
  // Read-only offline copy (IndexedDB) goes with the session.
  new Promise(resolve => {
   const request = indexedDB.deleteDatabase('crono-offline');
   request.onsuccess = request.onerror = request.onblocked = () => resolve();
   // A blocked delete stays pending and completes once the other tab closes it.
  }),
 ]));
});
self.addEventListener('fetch', event => {
 if (event.request.method !== 'GET') return;
 const url = new URL(event.request.url);
 if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
 // No API, authenticated document, RSC response or user data is ever cached.
 // Read without opening: a late icon request after LOGOUT must not recreate a deleted cache.
 if (SHELL.includes(url.pathname)) {
  event.respondWith(caches.match(event.request, { cacheName: CACHE }).then(hit => hit || fetch(event.request)));
  return;
 }
 if (event.request.mode === 'navigate') event.respondWith(fetch(event.request).catch(() => caches.match(path('offline.html'), { cacheName: CACHE }).then(hit => hit || new Response('Sin conexión', { status: 503 }))));
});

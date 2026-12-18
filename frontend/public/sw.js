const CACHE_NAME = 'riwaayat-shell-v2';
const APP_SHELL = ['/', '/index.html'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (new URL(request.url).pathname.startsWith('/api/')) return;
  event.respondWith(fetch(request).then(response => {
    const path = new URL(request.url).pathname;
    const cacheable = response.ok && (request.mode === 'navigate' || /\.(?:js|css|svg|png|jpg|jpeg|webp|woff2?)($|\?)/i.test(path));
    if (!cacheable) return response;
    return caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone())).then(() => response);
  }).catch(async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') return caches.match('/index.html');
    return new Response('Offline resource unavailable', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }));
});

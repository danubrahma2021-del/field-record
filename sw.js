/* Field Record, local edition. Cache the application resources only. */
'use strict';
const scope = self.registration.scope;
const prefix = 'field-record-local:' + scope + ':';
const version = prefix + 'v25.0';
const entry = new URL('index.html', scope).href;
const assets = ['manifest.json', 'icon-192.png', 'icon-512.png', 'icon-1024.png', 'apple-touch-icon.png', 'price.json']
  .map(path => new URL(path, scope).href);
const cdns = new Set(['cdn.jsdelivr.net','tessdata.projectnaptha.com','unpkg.com']);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.add(new Request(entry, {cache: 'reload'}));
    await Promise.allSettled(assets.map(url => cache.add(new Request(url, {cache: 'reload'}))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== version).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function resource(request, key, preferCache) {
  const cache = await caches.open(version);
  const cached = await cache.match(key);
  if (preferCache && cached) return cached;
  try {
    const response = await fetch(request);
    if (response.status >= 500 && cached) return cached;
    if ((response.ok && response.status !== 206 || response.type === 'opaque') && !response.redirected) {
      try { await cache.put(key, response.clone()); } catch (_) { /* Still usable if storage is full. */ }
    }
    return response;
  } catch (error) {
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const path = url.origin + url.pathname;
  if (path === scope || path === entry) {
    event.respondWith(resource(request, entry, false));
  } else if (assets.includes(path)) {
    event.respondWith(resource(request, path, false));
  } else if (url.protocol === 'https:' && cdns.has(url.hostname)) {
    event.respondWith(resource(request, request, true));
  }
});

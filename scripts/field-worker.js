// Build injects a versioned list of public files. Never cache a request to an API or a share link.
const files = __FIELD_FILES__.map((path) => new URL(path, self.registration.scope).href);
const version = 'starhop-field-__FIELD_VERSION__';
const index = new URL('index.html', self.registration.scope).href;
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      try {
        await cache.addAll(files.map((url) => new Request(url, { cache: 'reload', credentials: 'omit' })));
      } catch (error) {
        await caches.delete(version);
        throw error;
      }
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('starhop-field-') && key !== version) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.hash = '';
  if (request.mode === 'navigate' && (url.href === self.registration.scope || url.href === index)) {
    event.respondWith(fetch(request).catch(async () => (await caches.open(version)).match(index)));
  } else if (files.includes(url.href)) {
    event.respondWith(
      (async () => {
        const stored = await (await caches.open(version)).match(url.href);
        return stored || fetch(request);
      })(),
    );
  }
});

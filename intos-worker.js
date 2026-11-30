const buildId = "64bf5085ac4bfc5f6fd2";
const shellFiles = ["index.html","assets/brand/intos-mark.png","assets/brand/sign-in.webp","assets/brand/startup.css","assets/experimentRuntime-nM0MxWKZ.js","assets/index-1smnbCWj.css","assets/index-Cre6SO1-.js","assets/maps/demo-map.png","assets/profile/avatar.png","assets/profile/avatar2.png","assets/profile/avatar3.png"];
// The build inserts buildId and shellFiles. Resolve using the registration scope so a
// root install and a Pages project install can share this same worker implementation.
const scope = self.registration.scope;
const prefix = `intos-shell:${encodeURIComponent(scope)}:`;
const cacheName = prefix + buildId;
const shellUrl = new URL('index.html', scope).href;
const assetPrefix = new URL('assets/', scope).href;
const staticUrls = new Set(shellFiles.map((path) => new URL(path, scope).href));
const appRoute = /^(?:(?:general|opportunity|development|workspace|system)(?:\/[a-zA-Z0-9_-]+)*\/?|index\.html)?$/;

async function previousCacheNames() {
  return (await caches.keys()).filter((name) => name.startsWith(prefix) && name !== cacheName);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // addAll commits this set atomically. Keep the old worker active if any file failed.
    try {
      await cache.addAll([...staticUrls].map((url) => new Request(url, { cache: 'reload' })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const previous = await previousCacheNames();
    // A tab may still be running the previous document after this worker activates.
    await Promise.all(previous.slice(0, -1).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

// Only the local demo launcher may activate its matching installed build immediately.
self.addEventListener('message', (event) => {
  if (new URL(scope).hostname !== '127.0.0.1' ||
      event.source?.url !== new URL('preview-launch.html', scope).href ||
      event.data?.buildId !== buildId) return;

  if (event.data.type === 'INTOS_ACTIVATE_PREVIEW') event.waitUntil(self.skipWaiting());
  if (event.data.type === 'INTOS_PREVIEW_VERSION') event.ports[0]?.postMessage(buildId);
});

async function previousAssetOrNetwork(request) {
  const previous = (await previousCacheNames()).at(-1);
  if (previous) {
    const asset = await caches.match(request, { cacheName: previous });
    if (asset) return asset;
  }
  return fetch(request);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && appRoute.test(url.pathname.slice(new URL(scope).pathname.length))) {
    // Serve the HTML and chunks from the same installed build. A reverse proxy can
    // return HTTP 200 and an unrelated landing page when the upstream is offline.
    event.respondWith(caches.match(shellUrl, { cacheName }).then((shell) => shell || fetch(request)));
  } else if (staticUrls.has(url.href) && !request.headers.has('range')) {
    event.respondWith(caches.match(request, { cacheName }).then((asset) => asset || fetch(request)));
  } else if (url.href.startsWith(assetPrefix) && !request.headers.has('range')) {
    event.respondWith(previousAssetOrNetwork(request));
  }
});

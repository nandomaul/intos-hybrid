// The build inserts buildId and shellFiles. Resolve using the registration scope so a
// root install and a Pages project install can share this same worker implementation.
const scope = self.registration.scope;
const prefix = `intos-shell:${encodeURIComponent(scope)}:`;
const cacheName = prefix + buildId;
const shellUrl = new URL('index.html', scope).href;
const staticUrls = new Set(shellFiles.map((path) => new URL(path, scope).href));
const logoVideo = new URL('assets/brand/hero-loop.mp4', scope).href;
const appRoute = /^(?:(?:general|opportunity|development|workspace|system)(?:\/[a-zA-Z0-9_-]+)*\/?|index\.html)?$/;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // addAll commits this set atomically. Keep the old worker active if any file failed.
    await cache.addAll([...staticUrls].map((url) => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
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

// Serving single byte ranges lets the browser seek the bundled MP4 when offline.
async function logoRange(request) {
  const cached = await caches.match(logoVideo, { cacheName });
  if (!cached) return fetch(request);
  const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('range').trim());
  if (!range || (!range[1] && !range[2])) return cached;
  const ifRange = request.headers.get('if-range');
  if (ifRange && ifRange !== cached.headers.get('etag') && ifRange !== cached.headers.get('last-modified')) return cached;

  const video = await cached.blob();
  const size = video.size;
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  return new Response(video.slice(start, end + 1), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Type': 'video/mp4',
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${size}`,
    },
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && appRoute.test(url.pathname.slice(new URL(scope).pathname.length))) {
    // Serve the HTML and chunks from the same installed build. A reverse proxy can
    // return HTTP 200 and an unrelated landing page when the upstream is offline.
    event.respondWith(caches.match(shellUrl, { cacheName }).then((shell) => shell || fetch(request)));
  } else if (staticUrls.has(url.href)) {
    if (request.headers.has('range')) {
      if (url.href === logoVideo) event.respondWith(logoRange(request));
      return;
    }
    event.respondWith(caches.match(request, { cacheName }).then((asset) => asset || fetch(request)));
  }
});

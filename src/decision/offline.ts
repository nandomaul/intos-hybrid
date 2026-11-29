// Dev still uses Vite/HMR. Production caches only this build's static app files.
if (import.meta.env.PROD && window.isSecureContext && 'serviceWorker' in navigator) {
  const base = new URL(import.meta.env.BASE_URL, window.location.origin);
  navigator.serviceWorker.register(new URL('intos-worker.js', base), { scope: base.href })
    .catch(() => { /* Storage can be unavailable. The online workspace still works. */ });
}

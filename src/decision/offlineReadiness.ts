import { useEffect, useState } from 'react';

const base = new URL(import.meta.env.BASE_URL, window.location.origin);
const workerUrl = new URL('intos-worker.js', base).href;

function available() {
  return navigator.serviceWorker?.controller?.scriptURL === workerUrl;
}

export function useOfflineReadiness() {
  const [ready, setReady] = useState(available);
  useEffect(() => {
    const serviceWorker = navigator.serviceWorker;
    const update = () => setReady(available());
    serviceWorker?.addEventListener('controllerchange', update);
    update();
    return () => serviceWorker?.removeEventListener('controllerchange', update);
  }, []);
  return ready;
}

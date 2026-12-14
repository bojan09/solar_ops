'use client';
// Registers the service worker (production builds only) and, after sign-out (/?signed_out=1), removes everything this
// browser kept for offline work: the IndexedDB store and the service-worker caches.
import { useEffect } from 'react';
import { wipeAll } from '@/lib/offline/idb';

export function ServiceWorker() {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('signed_out')) {
      void wipeAll().finally(() => {
        try { localStorage.removeItem('solarops.lastField'); } catch { /* storage unavailable */ }
        url.searchParams.delete('signed_out');
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      });
      navigator.serviceWorker?.controller?.postMessage('clear');
    }
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => { /* unsupported or blocked: app works online */ });
    }
  }, []);
  return null;
}

// SolarOps service worker (hand-written, no build step).
//  * /_next/static/*, icons and the logo: cache first (static files; bump VERSION when the logo changes).
//  * Field pages (/app/<org>/field): network first, cached copy when offline. The page holds no user data;
//    the technician's work lives in IndexedDB on the phone.
//  * Other pages: network; offline → the cached /offline page.
//  * RSC requests offline: fail fast, so Next.js falls back to a full page load (served from cache above).
//  * Never touches other origins (Supabase), POSTs, or /auth.
//  * Push: shows the notification; a tap focuses an open SolarOps tab (or opens one) on the notification's link.
const VERSION = 'v3';
const STATIC = `solarops-static-${VERSION}`;
const PAGES = `solarops-pages-${VERSION}`;
const OFFLINE_URL = '/offline';
const FIELD = /^\/app\/[0-9a-f-]{36}\/field\/?$/;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll([OFFLINE_URL, '/logo.svg', '/icons/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('solarops-') && k !== STATIC && k !== PAGES) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'clear') e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('solarops-')).map((k) => caches.delete(k)))));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/auth/')) return;

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname === '/logo.svg') {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  const isRsc = req.headers.get('RSC') === '1' || url.searchParams.has('_rsc');
  if (isRsc) {
    e.respondWith(fetch(req).catch(() => Response.error()));
    return;
  }

  if (req.mode === 'navigate') {
    const field = FIELD.test(url.pathname);
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (field && res.ok && !res.redirected) { const copy = res.clone(); (await caches.open(PAGES)).put(url.pathname, copy); }
        return res;
      } catch {
        if (field) { const hit = await caches.match(url.pathname); if (hit) return hit; }
        return (await caches.match(OFFLINE_URL)) || Response.error();
      }
    })());
  }
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: e.data ? e.data.text() : 'SolarOps' }; }
  const url = typeof d.url === 'string' && d.url.startsWith('/app/') ? d.url : '/app';
  e.waitUntil(self.registration.showNotification(d.title || 'SolarOps', {
    body: d.body || '', tag: d.tag, renotify: !!d.tag, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/app', self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) if (new URL(w.url).origin === self.location.origin) { await w.focus(); return w.navigate(url); }
    return self.clients.openWindow(url);
  })());
});

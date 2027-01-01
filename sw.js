// Offline cache and notifications. Bump VERSION (and js/version.js) whenever a file changes.
const VERSION = '2027.01.01d', CACHE = `recon-${VERSION}`;
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/local.js', './js/account.js', './js/concepts.js', './js/i18n.js', './js/fr.js', './js/push.js', './js/version.js',
  './fonts/dela-latin.woff2', './fonts/instrument-sans-normal-latin.woff2', './icons/192.png', './icons/512.png', './icons/badge.png'];
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  // The account part is large: only devices that already use an account get it in advance.
  const account = await caches.match('./vendor/firebase.js') ? ['./vendor/firebase.js', './js/backend.js'] : [];
  await c.addAll([...SHELL, ...account].map((u) => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Only this app's caches: Perceverance shares the origin.
  for (const k of await caches.keys()) if (k.startsWith('recon-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const q = e.request;
  if (q.method !== 'GET' || new URL(q.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(q.mode === 'navigate' ? './index.html' : q, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(q);
    if (r.ok) c.put(q, r.clone());
    return r;
  })());
});
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch (x) { /* show the default text */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Reconnaissance', { body: d.body || "Today's concept is ready.", icon: 'icons/192.png', badge: 'icons/badge.png', tag: d.tag || 'daily', renotify: true, data: { url: d.url || './#today' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    for (const w of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
      if (!w.url.startsWith(self.registration.scope)) continue;
      try { await w.navigate(url); } catch (x) { /* focusing is enough */ }
      return w.focus();
    }
    return self.clients.openWindow(url);
  })());
});

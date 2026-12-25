// Service worker: la app abre rápido y funciona sin conexión con la última lista descargada.
const V = '20261225130026', SHELL = 'gr-shell-' + V, MEDIA = 'gr-media';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(['./', 'index.html', 'data.json', 'manifest.webmanifest', 'icons/icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== MEDIA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const red = async (req, cache) => {  // primero la red, si no hay conexión lo guardado
  try { const r = await fetch(req, { cache: 'no-store' }); if (r.ok) (await caches.open(cache)).put(req, r.clone()); return r; }
  catch (e) { const m = await caches.match(req, { ignoreSearch: true }); if (m) return m; throw e; }
};
const guardado = async (req, cache) => {  // primero lo guardado (imágenes y PDF no cambian)
  const m = await caches.match(req); if (m) return m;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') (await caches.open(cache)).put(req, r.clone()); return r;
};
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin && (u.pathname.includes('/img_listas/') || u.pathname.includes('/pdf/'))) e.respondWith(guardado(req, MEDIA));
  else if (u.origin === location.origin) e.respondWith(red(req, SHELL));
  else if (u.hostname === 'cdnjs.cloudflare.com') e.respondWith(guardado(req, SHELL));
});
// Avisos de listas nuevas (Web Push): muestra la notificación y, al tocarla, abre la app en esa lista.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (_) { m = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Lista de precios Petroperú', {
    body: m.body || 'Hay una nueva lista de precios.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    tag: m.tag || 'pp-lista', renotify: true, data: { url: m.url || '/' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (new URL(c.url).origin === location.origin) { c.postMessage({ pp: 'abrir', url }); return c.focus(); }  // app abierta: cambia a esa lista
    return self.clients.openWindow(url);
  }));
});

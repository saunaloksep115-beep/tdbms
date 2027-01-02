// TDBMS offline support: keeps the app files on the device so it opens instantly, with or without network.
const CACHE = 'tdbms-v16';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // data goes straight to Google
  const fresh = () => fetch(req).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(req, r.clone())); return r; });
  if (url.pathname.endsWith('config.js')) { // settings: try network first
    e.respondWith(fresh().catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  if (req.mode === 'navigate' || url.pathname.endsWith('.html')) { // the app page: newest version first; saved copy when offline or slow
    const saved = () => caches.match(req, { ignoreSearch: true }).then(h => h || caches.match('index.html'));
    const net = fetch(url.href, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(req, k)); } return r; });
    const slow = new Promise(ok => setTimeout(ok, 6000)).then(saved).then(h => h || net);
    e.respondWith(Promise.race([net, slow]).catch(saved));
    e.waitUntil(net.catch(() => {}));
    return;
  }
  // app files: open instantly from the device, update in the background for next time
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
    const net = fresh().catch(() => hit || caches.match('index.html'));
    return hit || net;
  }));
});

// Receipts service worker.
// HTML document: network-first so a new deploy always lands, cache fallback offline.
// Static assets: cache-first. Anthropic and Google APIs: never intercepted.
const CACHE = 'receipts-v1';
const SHARE = 'receipts-share'; // files shared from other apps, waiting for the page to take them
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // Macro and Heavy share this origin, so only ever delete caches that belong to this app
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('receipts-') && k !== CACHE && k !== SHARE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.method === 'POST' && url.pathname === new URL('./share', self.location).pathname) { e.respondWith(takeShare(req)); return; }
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp.ok) { const copy = resp.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
          return resp;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((cached) =>
      cached ||
      fetch(req).then((resp) => {
        if (resp.ok) { const copy = resp.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
        return resp;
      })
    )
  );
});

// The Android share sheet posts here (share_target in the manifest). Keep the files, then open the app.
async function takeShare(req) {
  try {
    const form = await req.formData();
    const cache = await caches.open(SHARE);
    let n = 0;
    for (const f of form.getAll('files')) {
      if (!f || !f.size) continue;
      await cache.put('./shared/' + Date.now() + '-' + (n++), new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || '') } }));
    }
  } catch (_) {}
  return Response.redirect('./?shared=1', 303);
}

// Berrak Zihin — Service Worker
// Strateji: gezinme (HTML) için ağ-öncelikli (güncellemeler telefona yansısın),
// statik varlıklar için önbellek-öncelikli, çevrimdışıyken önbellekten sun.
const CACHE = 'berrak-zihin-v4.0';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // index.html inmezse kurulum başarısız sayılır: eski sürüm ve eski önbellek yerinde kalır, sonraki açılışta yeniden denenir.
      .then(c => c.add('./index.html').then(() => Promise.allSettled(CORE.filter(u => u !== './index.html').map(u => c.add(u)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const isNav = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');

  // HTML: ağ-öncelikli → çevrimdışıysa önbellekteki index.html
  if (isNav) {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Diğer varlıklar: önbellek-öncelikli, arkada ağdan tazele
  e.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

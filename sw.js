/* Lokalè Hub service worker
 * - Semua file di domain ini diambil dari jaringan dulu supaya selalu versi terbaru;
 *   salinannya disimpan untuk dipakai saat offline atau saat sinyal lemah (lebih dari 3 detik).
 * - Permintaan ke luar domain ini (API Apps Script, font, pustaka QR) tidak disentuh sama sekali.
 */
const CACHE = 'lokale-hub-141d8c06a2';
const CORE = ['./', './manifest.webmanifest', './assets/icon-192.png', './assets/icon-512.png', './assets/icon-maskable-192.png', './assets/icon-maskable-512.png', './assets/icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf('lokale-hub-') === 0 && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const nav = req.mode === 'navigate';
  const key = nav ? './' : req;
  const net = fetch(req).then(res => {
    if (res && res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(key, copy));
    }
    return res;
  });
  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; resolve(r); } };
    // Sinyal lemah: setelah 3 detik pakai salinan tersimpan; versi baru tetap diunduh untuk pembukaan berikutnya.
    const t = nav ? setTimeout(() => { caches.match(key).then(finish); }, 3000) : null;
    net.then(r => { clearTimeout(t); finish(r); })
      .catch(() => { clearTimeout(t); caches.match(key).then(hit => finish(hit || (nav ? offlinePage() : Response.error()))); });
  }));
});

function offlinePage() {
  const html = '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="theme-color" content="#000000"><title>Tidak ada koneksi · Lokalè Hub</title>' +
    '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#000;color:#fff;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;padding:24px;box-sizing:border-box}' +
    'b{display:block;font-size:22px;margin:18px 0 6px}p{color:#C9C3BC;margin:0 0 22px;max-width:320px}' +
    'button{height:44px;padding:0 22px;border:0;border-radius:12px;background:#FF6533;color:#000;font:inherit;font-weight:700;cursor:pointer}' +
    '.ic{width:56px;height:56px;border-radius:18px 18px 8px 8px;background:#FF6533;margin:0 auto}</style></head>' +
    '<body><main><div class="ic" aria-hidden="true"></div><b>Tidak ada koneksi internet</b>' +
    '<p>Lokalè Hub butuh internet untuk mengambil data. Cek sinyal atau Wi-Fi, lalu coba lagi.</p>' +
    '<button type="button" onclick="location.reload()">Coba lagi</button></main></body></html>';
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

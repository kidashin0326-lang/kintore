/* オフライン用の仕組み。版を上げる時は js/app.js の K.VER・index.html の ?v= と同じにする */
const VER = '1.0.24';
const CACHE = 'kintore-' + VER;
const Q = '?v=' + VER;
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './css/app.css' + Q]
  .concat(['catalog', 'db', 'coach', 'backup', 'app', 'sound', 'today', 'sheet', 'level', 'chart', 'weight', 'ai', 'read', 'progress', 'history', 'settings'].map(n => `./js/${n}.js${Q}`));
const OWN = new Set(FILES.map(u => new URL(u, self.location).href)); /* テストページの ?t= などは保存しない */

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  /* 古い版の保存分だけ消す（動作確認ページの分には触らない） */
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kintore-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  /* アプリ本体のページはネット優先（更新を早く届ける）。3秒つながらないか圏外なら保存した分 */
  if (r.mode === 'navigate') {
    const u = r.url.split(/[?#]/)[0], scope = self.registration.scope;
    if (u !== scope && u !== scope + 'index.html') return; /* テストページなどは触らない */
    const net = fetch(r).then(res => {
      if (res.ok) return res; /* 保存し直さない（JSと版がずれないよう、ページは取り込み時の分だけ） */
      return caches.match('./index.html').then(h => h || res); /* エラーのページより保存した分 */
    });
    const late = new Promise(ok => setTimeout(ok, 3000)).then(() => caches.match('./index.html')).then(h => h || net);
    e.respondWith(Promise.race([net.catch(() => caches.match('./index.html')), late]).then(res => res || caches.match('./index.html')).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(h => h || fetch(r).then(res => {
    if (res.ok && res.type === 'basic' && OWN.has(r.url)) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); }
    return res;
  })));
});

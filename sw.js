/* オフライン用の仕組み。版を上げる時は js/app.js の K.VER・index.html の ?v= と同じにする */
const VER = '1.0.27';
const CACHE = 'kintore-' + VER;
const Q = '?v=' + VER;
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './fonts/BarlowCondensed-SemiBold.ttf', './fonts/BarlowCondensed-Bold.ttf', './css/app.css' + Q]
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
  /* アプリ本体のページは保存した分を先に使う（ページとJSの版が必ずそろう＝電波が悪くても真っ白にならない）。
     新しい版は、裏で取り込みが終わると app.js が読み直して入れ替える。保存した分が無い時だけネット */
  if (r.mode === 'navigate') {
    const u = r.url.split(/[?#]/)[0], scope = self.registration.scope;
    if (u !== scope && u !== scope + 'index.html') return; /* テストページなどは触らない */
    e.respondWith(caches.open(CACHE).then(c => c.match('./index.html')).then(h => h || fetch(r)));
    return;
  }
  e.respondWith(caches.match(r).then(h => h || fetch(r).then(res => {
    if (res.ok && res.type === 'basic' && OWN.has(r.url)) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); }
    return res;
  })));
});

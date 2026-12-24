// 画面のファイルだけを保存して、すぐ開けるようにする(翻訳の通信は保存しない)
const CACHE = 'honyaku-v43';
const FILES = ['./', './words.js', './exam.js', './game.js', './vocab.js', './chat.js', './wae.js', './gametab.js', './gramlearn.js', './gramlesson.js', './cal.js', './grammar.js', './manifest.json', './check.html', './logo.svg', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 新しい版を優先し、通信できないときだけ保存した版を使う。
  // ブラウザの一時保存(最大10分)を使わず、毎回サーバーに新しい版があるか確かめる
  e.respondWith(fetch(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});

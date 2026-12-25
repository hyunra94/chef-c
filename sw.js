// 냉파 레시피 service worker: 화면은 항상 최신(network-first), 오프라인이면 캐시
const CACHE = 'nangpa-v3';
const ASSETS = ['./', './index.html', './manifest.json', './css/app.css?v=5',
  './js/core.js?v=5', './js/importer.js?v=5', './js/ai.js?v=5', './js/art.js?v=5', './js/apps.js?v=5', './js/db.js?v=5', './js/app.js?v=5', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^(nangpa-|fridge-chef-cache-)/.test(k) && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // 같은 사이트의 GET 요청만 처리 (Supabase, Anthropic, 쿠팡 등은 그대로 통과)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});

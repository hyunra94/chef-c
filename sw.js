// 주소가 /chef/ 로 바뀌어서, 이 주소에 남은 예전 service worker와 저장본을 정리한다
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.delete('nangpa-v1').then(() => self.registration.unregister())));

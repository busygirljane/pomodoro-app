// Service Worker for Pomodoro App
const CACHE_NAME = 'pomodoro-v5';
const urlsToCache = [
    '/',
    '/index.html',
    '/styles.css',
    '/app.js',
    '/db.js',
    '/manifest.json',
    'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js'
];

// 설치 이벤트 - 캐시 생성 및 즉시 활성화
self.addEventListener('install', (event) => {
    self.skipWaiting(); // 즉시 활성화
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('캐시 열림');
                return cache.addAll(urlsToCache);
            })
            .catch((error) => {
                console.log('캐시 추가 실패:', error);
            })
    );
});

// 활성화 이벤트 - 오래된 캐시 삭제 및 즉시 클레임
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('오래된 캐시 삭제:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            return self.clients.claim(); // 즉시 제어권 획득
        })
    );
});

// Fetch 이벤트 - 네트워크 우선 전략 (개발 중)
self.addEventListener('fetch', (event) => {
    event.respondWith(
        fetch(event.request)
            .then((response) => {
                // 유효한 응답이면 캐시에 저장
                if (response && response.status === 200) {
                    const responseToCache = response.clone();
                    caches.open(CACHE_NAME)
                        .then((cache) => {
                            cache.put(event.request, responseToCache);
                        });
                }
                return response;
            })
            .catch(() => {
                // 네트워크 실패 시 캐시에서 반환
                return caches.match(event.request)
                    .then((response) => {
                        if (response) {
                            return response;
                        }
                        console.log('네트워크 요청 실패');
                    });
            })
    );
});

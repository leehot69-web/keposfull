// A simple, robust service worker for offline functionality

const CACHE_NAME = 'ke-pedidos-cache-v1';

// List of essential assets to be cached on installation
const URLS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  'https://i.imgur.com/5Fk4Fln.png', // App Icon / Logo
  'https://cdn.tailwindcss.com',
  // Note: Caching opaque responses (like from Google Fonts) works but we can't inspect them.
  // This is generally fine for this use case.
  'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap',
  'https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&display=swap'
];

// Install event: triggered when the service worker is first registered.
self.addEventListener('install', event => {
  // We stall the installation until the cache is populated
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        // Add all core assets to the cache
        return cache.addAll(URLS_TO_CACHE);
      })
      .catch(err => {
        console.error('Failed to open cache or add URLs:', err);
      })
  );
});

// Activate event: triggered after installation. Used to clean up old caches.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          // If a cache is found that's not our current one, we delete it
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  // Ensures the new service worker takes control immediately
  return self.clients.claim();
});

// Fetch event: triggered for every network request made by the page.
self.addEventListener('fetch', event => {
  // We only handle GET requests, as other requests (POST, etc.) are dynamic.
  if (event.request.method !== 'GET') {
      return;
  }
    
  event.respondWith(
    // 1. Try to find the request in the cache
    caches.match(event.request)
      .then(response => {
        // If a cached response is found, return it
        if (response) {
          return response;
        }
        
        // 2. If not in cache, fetch it from the network
        return fetch(event.request).then(
            (networkResponse) => {
                // We don't cache responses from the CDN as they are versioned
                // and it could lead to large cache sizes. We focus on the app shell.
                return networkResponse;
            }
        ).catch(error => {
            // Handle network errors (e.g., when offline)
            console.error('Fetch failed; returning offline page if available.', error);
            // Optionally, return a custom offline fallback page:
            // return caches.match('/offline.html');
        });

      })
  );
});
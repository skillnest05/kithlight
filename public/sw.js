// Keeps the app working without internet, and shows messages that wake this device.
const CACHE = 'kithlight-1';
const isOurs = (url) => url.origin === self.location.origin;
const stays = (path) => /^\/(voice|sound|things|people|scenes|fonts|_next\/static)\//.test(path) || path === '/ear.js';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  const { keep, drop } = event.data ?? {};
  if (!Array.isArray(keep)) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      for (const request of await cache.keys()) {
        if (drop.some((start) => new URL(request.url).pathname.startsWith(start))) await cache.delete(request);
      }
      const waiting = [];
      for (const url of keep) if (url === '/app' || !(await cache.match(url))) waiting.push(url);
      const fetchOne = async () => {
        for (let url = waiting.shift(); url; url = waiting.shift()) {
          const answer = await fetch(url).catch(() => null);
          if (answer?.ok) await cache.put(url, answer);
        }
      };
      // Six at once is quick and leaves room for what the page itself loads.
      await Promise.all(Array.from({ length: 6 }, fetchOne));
      event.source?.postMessage({ kept: keep.length });
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !isOurs(url) || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    if (url.pathname !== '/app') return;
    // The newest page if there is a connection, else the saved one. A weak connection does not hold it up.
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const saved = await cache.match('/app');
        const fresh = fetch(request).then((answer) => {
          if (answer.ok) event.waitUntil(cache.put('/app', answer.clone()));
          return answer;
        });
        if (!saved) return fresh;
        const late = new Promise((done) => setTimeout(() => done(saved), 4000));
        return Promise.race([fresh.catch(() => saved), late]);
      })(),
    );
    return;
  }
  if (!stays(url.pathname)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const saved = await cache.match(url.pathname);
      if (saved) return saved;
      const answer = await fetch(request);
      // Parts of the app are kept as soon as they are used. Voices and pictures only when the app asks.
      if (answer.ok && url.pathname.startsWith('/_next/static/') && (await cache.match('/app'))) event.waitUntil(cache.put(url.pathname, answer.clone()));
      return answer;
    }),
  );
});

self.addEventListener('push', (event) => {
  let text = {};
  try {
    text = event.data?.json() ?? {};
  } catch {
    // A message that cannot be read still tells that there is something to look at.
  }
  event.waitUntil(
    self.registration.showNotification(text.title ?? 'Kithlight', { body: text.body ?? '', icon: '/icon-192.png', badge: '/icon-192.png', tag: text.topic ?? 'kithlight', requireInteraction: text.topic === 'help' }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((open) => {
      const page = open.find((client) => new URL(client.url).pathname === '/app');
      return page ? page.focus() : self.clients.openWindow('/app');
    }),
  );
});

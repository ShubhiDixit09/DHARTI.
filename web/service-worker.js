/**
 * DHARTI - Opens the screens without signal, so that field surveys can be taken anywhere.
 * The server's copy is always used when it can be reached. Answers from /api/ are never stored here.
 */
const CACHE = "dharti-screens";

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch("/", { cache: "no-store" });
    const html = await page.clone().text();
    await cache.put("/", page);
    const files = [...html.matchAll(/(?:src|href)="((?:js|css|data|assets)\/[^"]+)"/g)].map(match => "/" + match[1]);
    // One missing picture must not stop the rest.
    await Promise.allSettled([...new Set(files)].map(file => cache.add(file)));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  const isScreen = request.method === "GET" && url.origin === self.location.origin
    && !url.pathname.startsWith("/api/") && !url.pathname.startsWith("/downloads/");
  if (!isScreen) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === "navigate" ? "/" : request;
    try {
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(key, response.clone()));
      return response;
    } catch (error) {
      const stored = await cache.match(key, { ignoreSearch: true });
      if (stored) return stored;
      throw error;
    }
  })());
});

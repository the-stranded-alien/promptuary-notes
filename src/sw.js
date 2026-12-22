// The offline copy. scripts/offline.mjs fills in the build id and the files.
// Notes themselves are never here: they are in localStorage.
const PREFIX = "notes-shell-";
const CACHE = `${PREFIX}__BUILD_ID__`;
const FILES = ["__FILES__"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    // The build before this one stays, for tabs that still run it
    const old = keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE);
    await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname === "/sw.js") return;
  if (request.mode === "navigate") {
    // The newest page when there is a network that answers, the kept one otherwise
    e.respondWith(fetch(request, { signal: AbortSignal.timeout(4000) }).catch(async () => (await caches.match("/", { cacheName: CACHE })) ?? Response.error()));
    return;
  }
  e.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit ?? fetch(request)));
});

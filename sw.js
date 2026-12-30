// Bump CACHE when any cached file changes so installed copies refresh.
const CACHE = "space-adventure-v4";
const FILES = ["./", "index.html", "style.css?v=4", "js/main.js?v=4", "js/engine.js", "js/render.js", "js/audio.js", "js/storage.js", "manifest.webmanifest",
  "assets/PlayerShip.png", "assets/EnemyShip.png", "assets/stillBackground.png",
  "assets/GameIcon.png", "assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first so updates show up when online; cache is the offline fallback.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((res) => {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request)));
});

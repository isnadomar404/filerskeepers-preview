// Serves the decrypted site from Cache Storage. Until the right password has been entered
// the cache is empty, so every request falls through to the network (the locked login page).
// f3683c88dfe4 is replaced per deploy, so a new deploy clears the old unlocked copy.
const CACHE = "fk-preview-f3683c88dfe4";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("fk-preview-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
);

self.addEventListener("message", (e) => {
  if (e.data === "lock") e.waitUntil(caches.delete(CACHE));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return;
  // Decode so "%5B...path%5D" matches the "[...path]" folder name the files were stored under.
  let path = decodeURIComponent(url.pathname.slice(scope.length));
  if (path === "sw.js" || path === "site.enc") return;
  if (path === "" || path.endsWith("/")) path += "index.html";
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(scope + path);
      if (hit) return hit;
      // Unknown path inside an unlocked site: serve the site's own 404 page if we have one.
      if (req.mode === "navigate") {
        const nf = await cache.match(scope + "404.html");
        if (nf) return new Response(nf.body, { status: 404, headers: nf.headers });
      }
      return fetch(req);
    })
  );
});

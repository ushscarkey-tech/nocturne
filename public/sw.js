// Nocturne's service worker: the app opens even without a connection.
// Pages are fetched fresh when online (so a new version shows up at once),
// with a short timeout before the last copy is used; build files, fonts and
// photographs come straight from the cache.
//
// Every deploy gets its own caches, and older ones are deleted on activation,
// so changed fonts, photographs and icons reach existing users and old build
// chunks don't pile up (a full origin is evicted whole under storage
// pressure, and that would take the traveller's local data with it).
// The deploy workflow stamps BUILD below; elsewhere a `?v=` on the script URL
// is used, and failing both, the version stays "dev".
const BUILD = "__NOCTURNE_BUILD__";
const VERSION = BUILD.indexOf("__NOCTURNE") === 0 ? new URL(self.location.href).searchParams.get("v") || "dev" : BUILD;
const PAGES = "nocturne-pages-" + VERSION;
const ASSETS = "nocturne-assets-" + VERSION;
const SCOPE = new URL(self.registration.scope).pathname;
const FOREVER = ["_next/static/", "fonts/", "scene/", "landing/walk/", "icons/"].map((p) => SCOPE + p);
const START = SCOPE + "tonight/";
/** How long a page request waits for the network before the cached copy is used. */
const NETWORK_TIMEOUT_MS = 3000;

self.addEventListener("install", (event) => {
  // The app's own first page, so an installed Nocturne opens offline.
  event.waitUntil(
    caches
      .open(PAGES)
      .then((c) => Promise.allSettled([c.add(START), c.add(SCOPE)]))
      .catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const old = keys.filter((k) => k.startsWith("nocturne-") && k !== PAGES && k !== ASSETS);
      // If the new start page couldn't be fetched at install, carry the old one over so offline still works.
      const pages = await caches.open(PAGES);
      if (!(await pages.match(START))) {
        for (const k of old.filter((k) => k.startsWith("nocturne-pages-"))) {
          const hit = await (await caches.open(k)).match(START);
          if (hit) {
            await pages.put(START, hit);
            break;
          }
        }
      }
      await Promise.all(old.map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  if (url.pathname === SCOPE + "sw.js") return;

  if (FOREVER.some((p) => url.pathname.startsWith(p))) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  event.respondWith(
    caches.open(PAGES).then(async (cache) => {
      const fromCache = async () =>
        (await cache.match(req, { ignoreSearch: req.mode === "navigate" })) ??
        (req.mode === "navigate" ? ((await cache.match(START)) ?? (await cache.match(SCOPE))) : undefined);
      const network = fetch(req).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      });
      // A weak connection shouldn't hang the app: after a few seconds, use the cached copy
      // (the network response still refreshes the cache when it arrives).
      const timeout = new Promise((resolve) => setTimeout(() => resolve("timeout"), NETWORK_TIMEOUT_MS));
      try {
        const first = await Promise.race([network, timeout]);
        if (first !== "timeout") return first;
        const hit = await fromCache();
        if (hit) {
          event.waitUntil(network.catch(() => {}));
          return hit;
        }
        return await network;
      } catch (err) {
        const hit = await fromCache();
        if (hit) return hit;
        throw err;
      }
    }),
  );
});

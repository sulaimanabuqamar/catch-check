// Catch Check service worker: cache first, refresh in the background.
// The rules ship inside the app bundle, so a cached app = cached rules. Fish photos are cached as they are viewed.
const CACHE = "catch-check-v11";
const SHELL = ["/", "/fish", "/check", "/trips", "/settings", "/settings/rules", "/batch", "/map", "/plans"];
const THUMBS = ["bisar", "dhila", "dorado", "farsh", "faskar", "gabit", "great-barracuda", "hamour-suman", "hamour", "jash-sal", "jash-zarya", "jid", "kanaad", "kawakawa", "kofer", "parrotfish", "safi", "sekal", "shaari", "shark", "shekhali", "sooli", "yanam", "yellowfin-tuna", "zeraidi"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(async (c) => {
        // straight from the server, never a copy the browser kept from the version before
        await c.addAll(SHELL.map((p) => new Request(p, { cache: "reload" })));
        // the styles and scripts those pages need, so the app opens with no signal right after an update
        const files = new Set();
        for (const p of SHELL) {
          const html = await (await c.match(p)).text();
          for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) files.add(m[0].replace(/&amp;/g, "&"));
        }
        await Promise.allSettled([...files].map((f) => c.add(f)));
        // the app's fonts are named inside the styles
        const fonts = new Set();
        for (const f of files) {
          if (!/\.css(\?|$)/.test(f)) continue;
          const css = await (await c.match(f))?.text();
          for (const m of (css ?? "").matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)) fonts.add(new URL(m[1], new URL(f, self.location.origin)).pathname);
        }
        await Promise.allSettled([...fonts].map((f) => c.add(f)));
        // the small fish pictures in the lists
        await Promise.allSettled(THUMBS.map((id) => c.add(`/fish/thumb/${id}.jpg`)));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin")) return; // never cache the counter

  // Pages: network first (so updates arrive at once), cached copy when offline.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        // offline: the cached page, also when the address has a query (/check?pending=…)
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("/"))),
    );
    return;
  }

  // Scripts, styles, photos: cache first (file names change when content changes).
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});

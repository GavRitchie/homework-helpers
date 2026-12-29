// Keeps the workout page usable with no signal. Its scope is /workout/, so the other helpers are unaffected.
const APP = "workout-app";
const FONTS = "workout-fonts";
const PAGE = self.registration.scope;
// Hosts often send "Vary: Origin", which would otherwise make saved scripts look like a mismatch.
const MATCH = { ignoreVary: true };

/** Fetches the newest page and stores it with every file it refers to, then drops files from older builds. */
async function refresh() {
  const response = await fetch(PAGE, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Workout page returned ${response.status}`);
  const html = await response.text();
  const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((match) => new URL(match[1], PAGE))
    .filter((url) => url.origin === self.location.origin)
    .map((url) => url.href);
  const cache = await caches.open(APP);
  const missing = [];
  for (const file of files) if (!(await cache.match(file, MATCH))) missing.push(file);
  await cache.addAll(missing);
  const page = () => new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  await cache.put(PAGE, page());
  const keep = new Set([PAGE, ...files]);
  for (const request of await cache.keys()) if (!keep.has(request.url)) await cache.delete(request);
  return page();
}

async function openPage(fresh) {
  const cached = await caches.match(PAGE);
  if (!cached) return fresh;
  // Weak gym signal shouldn't hold up the workout: after three seconds, use the saved copy.
  const slow = new Promise((resolve) => setTimeout(resolve, 3000, cached));
  return Promise.race([fresh.catch(() => cached), slow]);
}

async function fromCache(request, name) {
  const cache = await caches.open(name);
  const cached = await cache.match(request, MATCH);
  if (cached) return cached;
  const response = await fetch(request);
  if (name === FONTS && (response.ok || response.type === "opaque")) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("install", (event) => event.waitUntil(refresh().then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate") {
    const fresh = refresh();
    event.waitUntil(fresh.catch(() => {}));
    event.respondWith(openPage(fresh));
  } else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(fromCache(request, FONTS));
  } else if (url.origin === self.location.origin) {
    event.respondWith(fromCache(request, APP));
  }
});

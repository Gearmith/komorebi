/*
 * Opens the app from the device. Page shells are static and carry no reader
 * data (the library lives in localStorage), so a stored shell is shown at once
 * and refreshed in the background for the next visit.
 */
const SHELLS = "komorebi-shells-v2";
const ASSETS = "komorebi-assets-v1";
/** Chapters kept for reading offline. The app fills and empties it; see `src/lib/saved-chapters.ts`. */
const CHAPTERS = "komorebi-chapters-v2";
/** Covers, so they are there as soon as it opens. */
const COVERS = "komorebi-covers-v1";
/** Answers of the source. The app fills it; see `src/lib/stored-responses.ts`. */
const RESPONSES = "komorebi-responses-v2";
const CURRENT_CACHES = [SHELLS, ASSETS, CHAPTERS, COVERS, RESPONSES];
const SHELL_PATHS = ["/", "/library", "/discover", "/settings", "/manga", "/read"];
const ASSET_PREFIX = "/_next/static/";
/** A few deployments' worth of files; the oldest ones go first. */
const MAX_ASSETS = 160;
/** Around 20 MB, nearly all of them shrunk; the oldest ones go first. */
const MAX_COVERS = 400;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(storeMissingShells());
});

self.addEventListener("activate", (event) => event.waitUntil(Promise.all([self.clients.claim(), deleteOldCaches()])));

// The app asks for this once signed in: before that, every page is a redirect.
self.addEventListener("message", (event) => {
  if (event.data === "store-shells") event.waitUntil(storeMissingShells());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname.startsWith(ASSET_PREFIX)) event.respondWith(asset(request));
  else if (url.pathname === "/api/img") event.respondWith(isCover(url) ? cover(event) : chapterPage(request));
  else if (request.mode === "navigate" && SHELL_PATHS.includes(url.pathname)) event.respondWith(page(event, url.pathname));
});

/** Caches of earlier versions, which nothing reads any more. */
async function deleteOldCaches() {
  const old = (await caches.keys()).filter((name) => name.startsWith("komorebi-") && !CURRENT_CACHES.includes(name));
  await Promise.all(old.map((name) => caches.delete(name)));
}

/** New chapters, found by the server. */
self.addEventListener("push", (event) => {
  const { title, body, url, tag } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, tag, icon: "/icons/192.png", data: { url } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openPage(event.notification.data.url));
});

async function openPage(url) {
  const [open] = await self.clients.matchAll({ type: "window" });
  if (!open) return void (await self.clients.openWindow(url));
  await open.focus();
  // The app moves there by itself, without loading again.
  open.postMessage({ type: "open", url });
}

async function page(event, path) {
  const stored = await caches.match(path, { cacheName: SHELLS, ignoreVary: true });
  const refresh = refreshShell(path).catch(() => undefined);
  event.waitUntil(refresh);
  return stored ?? fetch(event.request);
}

/** Build files have a content hash in their name, so a stored one never goes stale. */
async function asset(request) {
  const stored = await caches.match(request.url, { cacheName: ASSETS, ignoreVary: true });
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    const cache = await caches.open(ASSETS);
    await cache.put(request.url, copy).catch(() => undefined);
  }
  return response;
}

/** Shrunk (`w`) or at its original size (`cover`). */
function isCover(url) {
  return url.searchParams.has("w") || url.searchParams.has("cover");
}

/** The address of a cover names one image, so a stored one is always right. */
async function cover(event) {
  const { request } = event;
  const stored = await caches.match(request.url, { cacheName: COVERS, ignoreVary: true }).catch(() => undefined);
  if (stored) return stored;
  const response = await fetch(request);
  // Stored after answering: the reader does not wait for it.
  if (response.ok) event.waitUntil(storeCover(request.url, response.clone()).catch(() => undefined));
  return response;
}

async function storeCover(url, response) {
  const cache = await caches.open(COVERS);
  await cache.put(url, response);
  const stored = await cache.keys();
  await Promise.all(stored.slice(0, Math.max(0, stored.length - MAX_COVERS)).map((request) => cache.delete(request)));
}

/** A chapter page: the saved copy, or the network. */
async function chapterPage(request) {
  const stored = await caches.match(request.url, { cacheName: CHAPTERS, ignoreVary: true }).catch(() => undefined);
  return stored ?? fetch(request);
}

async function storeMissingShells() {
  const cache = await caches.open(SHELLS);
  for (const path of SHELL_PATHS) {
    if (!(await cache.match(path, { ignoreVary: true }))) await refreshShell(path).catch(() => undefined);
  }
}

async function refreshShell(path) {
  const response = await fetch(path, { redirect: "manual", cache: "no-cache", credentials: "same-origin" });
  // A redirect means the session ended: stop opening the app from the device.
  if (response.type === "opaqueredirect") return void (await caches.delete(SHELLS));
  if (!response.ok) return;

  // The shell is stored after its files, so a stored one can always start.
  const html = await response.clone().text();
  const assets = await caches.open(ASSETS);
  const files = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g));
  await Promise.all([...files].map(async (file) => (await assets.match(file, { ignoreVary: true })) ?? assets.add(file)));
  await (await caches.open(SHELLS)).put(path, response);

  const stored = await assets.keys();
  const oldest = stored.slice(0, Math.max(0, stored.length - MAX_ASSETS));
  await Promise.all(oldest.filter((request) => !files.has(new URL(request.url).pathname)).map((request) => assets.delete(request)));
}

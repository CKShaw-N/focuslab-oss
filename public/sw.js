// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/* FocusLab offline support.
 *
 * Learning records already live on the device, so the app should open without a network.
 * - Pages: network first, then the copy saved on this device, then the saved child home.
 * - Built files under /_next/static never change once published: cache first.
 * - Icons, pictures and fonts: saved copy first, refreshed in the background.
 * - Server APIs, guardian, admin and setup pages are never saved.
 * Bump VERSION to drop every saved copy on the next visit.
 */
const VERSION = "v1";
const PAGES = `focuslab-pages-${VERSION}`;
const STATIC = `focuslab-static-${VERSION}`;
const ASSETS = `focuslab-assets-${VERSION}`;
const KEEP = new Set([PAGES, STATIC, ASSETS]);
const HOME = "/child";
const LIMITS = { [PAGES]: 40, [ASSETS]: 150, [STATIC]: 300 };
const PRIVATE_PATHS = ["/api/", "/parent", "/admin", "/setup", "/auth"];

const isPrivate = (pathname) =>
  PRIVATE_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(prefix));

async function trim(cacheName) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const extra = keys.length - LIMITS[cacheName];
  for (let index = 0; index < extra; index += 1) await cache.delete(keys[index]);
}

async function put(cacheName, request, response) {
  if (!response || !response.ok || response.type !== "basic") return;
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
  await trim(cacheName);
}

/** Save the child home and the files it needs, so the first offline visit works. */
async function saveHome() {
  const response = await fetch(HOME, { cache: "no-store" });
  if (!response.ok) return;
  const html = await response.clone().text();
  await put(PAGES, HOME, response);
  const files = new Set(
    [...html.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g)].map((match) => match[1]),
  );
  const cache = await caches.open(STATIC);
  await Promise.all(
    [...files].map((file) =>
      fetch(file)
        .then((fileResponse) => (fileResponse.ok ? cache.put(file, fileResponse) : undefined))
        .catch(() => undefined),
    ),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    saveHome()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("focuslab-") && !KEEP.has(name))
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function page(request, url) {
  try {
    const response = await fetch(request);
    if (!isPrivate(url.pathname)) await put(PAGES, url.pathname, response.clone());
    return response;
  } catch (error) {
    if (isPrivate(url.pathname)) throw error;
    const cache = await caches.open(PAGES);
    const saved = (await cache.match(url.pathname)) ?? (await cache.match(HOME));
    if (saved) return saved;
    throw error;
  }
}

async function builtFile(request) {
  const cache = await caches.open(STATIC);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  await put(STATIC, request, response.clone());
  return response;
}

async function asset(request, event) {
  const cache = await caches.open(ASSETS);
  const saved = await cache.match(request);
  const refresh = fetch(request).then(async (response) => {
    await put(ASSETS, request, response.clone());
    return response;
  });
  if (saved) {
    event.waitUntil(refresh.catch(() => undefined));
    return saved;
  }
  return refresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // React Server Component requests carry live data; let them go straight to the network.
  if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") {
    event.respondWith(page(request, url));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(builtFile(request));
    return;
  }
  if (isPrivate(url.pathname) || url.pathname === "/sw.js") return;
  if (
    /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|ttf|webmanifest|json|mp3|webm)$/i.test(url.pathname)
  ) {
    event.respondWith(asset(request, event));
  }
});

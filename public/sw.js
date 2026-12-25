/* CarMart Ethiopia public-only service worker. */
const VERSION = "carmart-v2";
const PUBLIC_CACHE = `${VERSION}-public`;
const ASSET_CACHE = `${VERSION}-assets`;
const OFFLINE_URL = "/offline";
const PRIVATE_PREFIXES = ["/api", "/admin", "/dealer", "/dealership", "/account", "/login", "/sell", "/favorites"];
const PUBLIC_NAVIGATION = new Set(["/", "/cars", "/dealerships", "/offline"]);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(ASSET_CACHE).then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("carmart-") && ![PUBLIC_CACHE, ASSET_CACHE].includes(key)).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

function hasSessionCookie(request) {
  const cookie = request.headers.get("cookie") || "";
  return cookie.includes("carmart_session=") || cookie.includes("carmart_session_demo=") || cookie.includes("carmart_demo_session=");
}

function isPrivateRequest(request, url) {
  return PRIVATE_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)) || hasSessionCookie(request);
}

function isPublicPage(url) {
  return url.search === "" && (PUBLIC_NAVIGATION.has(url.pathname) || /^\/cars\/[a-z0-9-]+$/.test(url.pathname));
}

function isPublicAsset(url) {
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/images/") || url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest") return true;
  if (url.pathname === "/_next/image") return (url.searchParams.get("url") || "").startsWith("/images/");
  return false;
}

async function trimCache(cacheName, maximum) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maximum) await Promise.all(keys.slice(0, keys.length - maximum).map((key) => cache.delete(key)));
}

async function networkFirst(request, url) {
  const cache = await caches.open(PUBLIC_CACHE);
  try {
    const response = await fetch(request);
    // Next marks cookie-aware SSR as no-store. Preserve that HTTP behavior,
    // but keep an offline copy only for cookieless public navigations. The
    // fetch handler never reaches this function for an authenticated request.
    const anonymous = !hasSessionCookie(request);
    if (response.ok && anonymous && isPublicPage(url) && !response.headers.get("set-cookie")) {
      await cache.put(request, response.clone());
      await trimCache(PUBLIC_CACHE, 40);
    }
    return response;
  } catch (error) {
    const exact = await cache.match(request);
    if (exact) return exact;
    if (request.mode === "navigate") {
      const offline = await caches.match(OFFLINE_URL);
      if (offline) return offline;
    }
    throw error;
  }
}

async function cacheFirst(request, url) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && isPublicAsset(url) && !(response.headers.get("cache-control") || "").includes("no-store")) {
    await cache.put(request, response.clone());
    await trimCache(ASSET_CACHE, 100);
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || isPrivateRequest(request, url)) return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, url));
    return;
  }
  if (isPublicAsset(url)) event.respondWith(cacheFirst(request, url));
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

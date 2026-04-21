const CACHE_NAME = "attendance-shell-v1";
const OFFLINE_URL = "/offline.html";
const SHELL_ASSETS = [
  "/",
  "/login",
  "/register",
  "/history",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  OFFLINE_URL,
];
const STORAGE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(SHELL_ASSETS);
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        }),
      );
    }),
  );
  self.clients.claim();
});

async function putWithTimestamp(request, response) {
  const cache = await caches.open(CACHE_NAME);
  const headers = new Headers(response.headers);
  headers.set("sw-fetched-at", Date.now().toString());
  const body = await response.clone().blob();
  const wrappedResponse = new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
  await cache.put(request, wrappedResponse.clone());
  return wrappedResponse;
}

async function purgeExpiredStorageEntries(cache) {
  const keys = await cache.keys();
  await Promise.all(
    keys.map(async (key) => {
      if (!key.url.includes("storage")) {
        return;
      }

      const response = await cache.match(key);
      const fetchedAt = response ? Number(response.headers.get("sw-fetched-at") || "0") : 0;
      if (!fetchedAt || Date.now() - fetchedAt > STORAGE_MAX_AGE) {
        await cache.delete(key);
      }
    }),
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET") {
    return;
  }

  if (url.href.includes(".supabase.co") && !url.href.includes("storage")) {
    event.respondWith(fetch(request));
    return;
  }

  if (url.href.includes("storage")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        await purgeExpiredStorageEntries(cache);
        const cached = await cache.match(request);

        if (cached) {
          const fetchedAt = Number(cached.headers.get("sw-fetched-at") || "0");
          if (fetchedAt && Date.now() - fetchedAt <= STORAGE_MAX_AGE) {
            return cached;
          }

          await cache.delete(request);
        }

        const response = await fetch(request);
        if (response.ok) {
          return putWithTimestamp(request, response);
        }
        return response;
      })(),
    );
    return;
  }

  if (url.pathname.includes("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) {
          return cached;
        }

        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      }),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const response = await fetch(request);
          if (response.ok) {
            await cache.put(request, response.clone());
          }
          return response;
        } catch {
          const cached = await cache.match(request);
          if (cached) {
            return cached;
          }
          const offline = await cache.match(OFFLINE_URL);
          if (offline) {
            return offline;
          }
          return new Response("Offline", { status: 503, statusText: "Offline" });
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cached = await cache.match(request);
        if (cached) {
          return cached;
        }
        throw new Error("Network request failed");
      }
    })(),
  );
});

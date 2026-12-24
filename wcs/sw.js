// X-Stage WCS is retired: remove its caches and unregister this service worker.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.includes("/xstage/wcs/")) await caches.delete(name);
  }
  await self.registration.unregister();
})()));

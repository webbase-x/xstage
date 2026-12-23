import { precacheAndRoute, createHandlerBoundToURL } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
declare const self: ServiceWorkerGlobalScope;
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(
  new NavigationRoute(
    createHandlerBoundToURL(
      new URL("index.html", self.registration.scope).pathname,
    ),
    {
      allowlist: [
        new RegExp(
          "^" + new URL(self.registration.scope).pathname + "(teacher)?([?]|$)",
        ),
      ],
    },
  ),
);
self.addEventListener("push", (e) => {
  const { title, url, ...options } = e.data!.json();
  e.waitUntil(
    self.registration.showNotification(title, {
      ...options,
      icon: self.registration.scope + "icon-192.png",
      badge: self.registration.scope + "icon-192.png",
      vibrate: [160, 80, 160],
      silent: false,
      data: { url },
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const url = new URL(self.registration.scope);
      url.search = new URL(
        e.notification.data.url,
        self.location.origin,
      ).search;
      if (url.origin !== self.location.origin) return;
      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const c = clients.find((w) => w.url.startsWith(self.registration.scope));
      if (c) {
        await c.navigate(url.href);
        await c.focus();
      } else await self.clients.openWindow(url.href);
    })(),
  );
});

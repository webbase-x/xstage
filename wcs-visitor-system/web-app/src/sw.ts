import { precacheAndRoute, createHandlerBoundToURL } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
declare const self: ServiceWorkerGlobalScope;
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(
  new NavigationRoute(createHandlerBoundToURL("/index.html"), {
    allowlist: [/^\/teacher(\?|$)/],
  }),
);
self.addEventListener("push", (e) => {
  const { title, url, ...options } = e.data!.json();
  e.waitUntil(
    self.registration.showNotification(title, {
      ...options,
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
      const url = new URL(e.notification.data.url, self.location.origin);
      if (url.origin !== self.location.origin) return;
      const [c] = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      if (c) {
        await c.navigate(url.href);
        await c.focus();
      } else await self.clients.openWindow(url.href);
    })(),
  );
});

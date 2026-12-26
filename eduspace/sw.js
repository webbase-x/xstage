// Retires the service worker of the previous address.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(k=>k.startsWith("edu"+"space-shell-")).map(k=>caches.delete(k))))
      .then(()=>self.registration.unregister())
      .then(()=>self.clients.matchAll({type:"window"}))
      .then(list=>list.forEach(c=>c.navigate(c.url)))
  );
});

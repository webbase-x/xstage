const CACHE_NAME="smis-shell-v0.21.2-smis212";
const SHELL=[
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./VERSION",
  "./assets/brand/logo.svg?v=smis212",
  "./assets/brand/logo-reverse.svg?v=smis212",
  "./assets/brand/wordmark.svg?v=smis212",
  "./assets/brand/wordmark-reverse.svg?v=smis212",
  "./assets/icon.svg?v=smis212",
  "./assets/smis-180.png?v=smis212",
  "./assets/smis-192.png?v=smis212",
  "./assets/smis-512.png?v=smis212",
  "./assets/css/smis.css?v=0.21.2",
  "./assets/css/app.css?v=0.21.2",
  "./assets/js/app.js?v=0.21.2",
  "./assets/js/version.js?v=0.21.2",
  "./assets/js/supabase.js?v=20260927-2",
  "./assets/js/config.js"
];

self.addEventListener("install",event=>{
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache=>cache.addAll(SHELL))
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith("smis-shell-")&&key!==CACHE_NAME).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;

  if(request.mode==="navigate"){
    event.respondWith(
      fetch(request,{cache:"no-store"})
        .then(response=>{
          if(response.ok){
            const copy=response.clone();
            caches.open(CACHE_NAME).then(cache=>cache.put("./index.html",copy));
          }
          return response;
        })
        .catch(()=>caches.match("./index.html"))
    );
    return;
  }

  if(!url.pathname.startsWith(new URL("./",self.location.href).pathname))return;

  const isFreshnessCritical=
    url.pathname.endsWith("/VERSION")||
    url.pathname.endsWith("/manifest.webmanifest")||
    url.pathname.endsWith("/index.html")||
    url.pathname.endsWith("/assets/js/app.js")||
    url.pathname.endsWith("/assets/js/version.js")||
    url.pathname.endsWith("/assets/css/app.css");

  event.respondWith(
    fetch(request,isFreshnessCritical?{cache:"no-store"}:undefined)
      .then(response=>{
        if(response.ok){
          const copy=response.clone();
          caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));
        }
        return response;
      })
      .catch(()=>caches.match(request).then(hit=>hit||caches.match(url.pathname.endsWith("/index.html")?"./index.html":request)))
  );
});

const CACHE_NAME="smis-shell-v0.21.51-smis212";
const SHELL=[
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./VERSION",
  "./assets/brand/logo.svg?v=smis212",
  "./assets/brand/logo-compact.svg?v=smis213",
  "./assets/brand/logo-reverse.svg?v=smis212",
  "./assets/brand/wordmark.svg?v=smis212",
  "./assets/brand/wordmark-reverse.svg?v=smis212",
  "./assets/icon.svg?v=smis214",
  "./assets/smis-180.png?v=smis214",
  "./assets/smis-192.png?v=smis214",
  "./assets/smis-512.png?v=smis214",
  "./assets/css/smis.css?v=0.21.51",
  "./assets/css/app.css?v=0.21.51",
  "./assets/js/app.js?v=0.21.51",
  "./assets/js/version.js?v=0.21.51",
  "./assets/js/supabase.js?v=20261226-1",
  "./assets/js/vendor/supabase-js-2.121.0.js",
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

  // Files whose address carries a version never change: serve them from the cache.
  if(url.searchParams.has("v")||url.pathname.includes("/assets/js/vendor/")){
    event.respondWith(
      caches.match(request).then(hit=>hit||fetch(request).then(response=>{
        if(response.ok){
          const copy=response.clone();
          caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));
        }
        return response;
      }))
    );
    return;
  }

  const isFreshnessCritical=
    url.pathname.endsWith("/VERSION")||
    url.pathname.endsWith("/manifest.webmanifest")||
    url.pathname.endsWith("/index.html");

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

self.addEventListener("push",event=>{
  let data={};
  try{data=event.data?event.data.json():{};}catch(_){}
  event.waitUntil(self.registration.showNotification(data.title||"X-Stage SMIS",{
    body:data.body||"",
    tag:data.tag||"smis",
    renotify:true,
    icon:"./assets/smis-192.png",
    data:{url:data.url||""}
  }));
});

self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const hash=String(event.notification.data?.url||"");
  const scope=self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{
      const open=list.find(client=>client.url.startsWith(scope));
      if(!open)return self.clients.openWindow(scope+hash);
      open.postMessage({type:"smis-open",hash});
      return open.focus();
    })
  );
});

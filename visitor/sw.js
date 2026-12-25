const VERSION="visitor-v2.5.2";
const scope=self.registration.scope;
const CACHE="xstage-visitor-"+VERSION;
const paths=["","index.html","style.css?v=19","app.js?v=44","config.js","card-ocr.js?v=10","camera-capture.js?v=4","card-bridge.js?v=4","drive.js?v=5","portrait-crop.js?v=2","assets/qr/jsqr-1.4.0.js","manifest.webmanifest?v=130","assets/visitor-mark-r130.svg","assets/visitor-icon-192-r130.png","assets/visitor-icon-512-r130.png","assets/visitor-mask-512-r130.png","assets/visitor-apple-180-r130.png","assets/visitor-favicon-32-r130.png","assets/visitor-favicon-64-r130.png","assets/visitor-badge-96-r130.png"];
self.addEventListener("install",event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(paths.map(p=>new Request(new URL(p,scope),{cache:"reload"})));await self.skipWaiting()})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const n of await caches.keys())if(n.startsWith("xstage-visitor-visitor-")&&n!==CACHE)await caches.delete(n);await self.clients.claim()})()));
self.addEventListener("fetch",event=>{
 const req=event.request,u=new URL(req.url);if(req.method!=="GET"||u.origin!==location.origin||!u.href.startsWith(scope))return;
 if(req.mode==="navigate"){event.respondWith(fetch(req,{cache:"no-store"}).catch(async()=>await caches.match(new URL("index.html",scope))||Response.error()));return}
 // Models are static public language data. Fetch/cache on demand so a
 // slow OCR model download never blocks PWA installation.
 const models=["assets/ocr-v1/tha.traineddata.gz","assets/ocr-v1/eng.traineddata.gz"];
 if(models.some(p=>new URL(p,scope).href===u.href)){
  event.respondWith((async()=>{const cache=await caches.open(CACHE),hit=await cache.match(req);if(hit)return hit;const response=await fetch(req);if(response.ok)try{await cache.put(req,response.clone())}catch{}return response})());return
 }
 // Only cache static app assets. Never cache user data, API calls, auth tokens or invitation URLs.
 if(!paths.some(p=>new URL(p,scope).href===u.href))return;
 // Newest files whenever online; the cached copy is only for offline use.
 event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req,{cache:"no-cache"});if(response.ok){await cache.put(req,response.clone()).catch(()=>{});return response}return await cache.match(req)||response}catch{return await cache.match(req)||Response.error()}})());
});
self.addEventListener("push",event=>{let p={};try{p=event.data?.json()||{}}catch{}
 const url=new URL(p.url||scope,scope);const target=url.origin===location.origin&&url.href.startsWith(scope)?url.href:scope;
 event.waitUntil(self.registration.showNotification(String(p.title||"X-Stage VISITOR").slice(0,150),{body:String(p.body||"มีผู้มาติดต่อ").slice(0,200),icon:scope+"assets/visitor-icon-192-r130.png",badge:scope+"assets/visitor-badge-96-r130.png",tag:String(p.tag||"visitor"),data:{url:target}}));
});
self.addEventListener("notificationclick",event=>{event.notification.close();event.waitUntil((async()=>{const url=new URL(event.notification.data?.url||scope,scope),target=url.origin===location.origin&&url.href.startsWith(scope)?url.href:scope;const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});const win=windows.find(w=>w.url.startsWith(scope));if(win){await win.navigate(target);await win.focus()}else await self.clients.openWindow(target)})())});

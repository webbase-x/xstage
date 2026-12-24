const VERSION="visitor-v1.0.1";
const scope=self.registration.scope;
const CACHE="xstage-visitor-"+VERSION;
const paths=["","index.html","style.css?v=1","app.js?v=2","config.js","card-ocr.js","manifest.webmanifest","assets/visitor-mark.svg","assets/icon-192.png","assets/icon-512.png","assets/mask-512.png","assets/apple-180.png","assets/favicon-64.png","assets/badge-96.png"];
self.addEventListener("install",event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(paths.map(p=>new Request(new URL(p,scope),{cache:"reload"})));await self.skipWaiting()})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const n of await caches.keys())if(n.startsWith("xstage-visitor-visitor-")&&n!==CACHE)await caches.delete(n);await self.clients.claim()})()));
self.addEventListener("fetch",event=>{
 const req=event.request,u=new URL(req.url);if(req.method!=="GET"||u.origin!==location.origin||!u.href.startsWith(scope))return;
 if(req.mode==="navigate"){event.respondWith(fetch(req,{cache:"no-store"}).catch(async()=>await caches.match(new URL("index.html",scope))||Response.error()));return}
 // Only cache static app assets. Never cache user data, API calls, auth tokens or invitation URLs.
 if(!paths.some(p=>new URL(p,scope).href===u.href))return;
 event.respondWith(caches.match(req).then(c=>c||fetch(req)));
});
self.addEventListener("push",event=>{let p={};try{p=event.data?.json()||{}}catch{}
 const url=new URL(p.url||scope,scope);const target=url.origin===location.origin&&url.href.startsWith(scope)?url.href:scope;
 event.waitUntil(self.registration.showNotification(String(p.title||"X-Stage VISITOR").slice(0,150),{body:String(p.body||"มีผู้มาติดต่อ").slice(0,200),icon:scope+"assets/icon-192.png",badge:scope+"assets/badge-96.png",tag:String(p.tag||"visitor"),data:{url:target}}));
});
self.addEventListener("notificationclick",event=>{event.notification.close();event.waitUntil((async()=>{const url=new URL(event.notification.data?.url||scope,scope),target=url.origin===location.origin&&url.href.startsWith(scope)?url.href:scope;const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});const win=windows.find(w=>w.url.startsWith(scope));if(win){await win.navigate(target);await win.focus()}else await self.clients.openWindow(target)})())});

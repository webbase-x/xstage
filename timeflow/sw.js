// Only cache this app's static files. No RPC, account data or shared parent caches.
const base = self.registration.scope;
const prefix = 'timeflow-' + new URL(base).pathname + '-';
const cacheKey = prefix+'1.2.0';
const shell = ['','index.html','app.webmanifest','style.css','app.js','views.js','logic.js','icons.js','api.js',
  'reports.js','reports.css','buddhist.js','settings.js','day.js','assets/thsarabunnew.ttf','assets/thsarabunnew-bold.ttf',
  'assets/mark.svg','assets/songkhla.svg','assets/NotoSansThai-Regular.ttf','assets/NotoSansThai-Bold.ttf','assets/icon-192.png','assets/icon-512.png']
  .map(path => new URL(path, base).href);
self.addEventListener('install', event=>event.waitUntil((async()=>{
  await (await caches.open(cacheKey)).addAll(shell.map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheKey)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!shell.includes(event.request.url))return;
  event.respondWith((async()=>{
    const store=await caches.open(cacheKey);
    try {
      const fresh=await fetch(event.request,{cache:'no-cache'});
      if(fresh.ok&&!fresh.redirected) await store.put(event.request,fresh.clone()).catch(()=>{});
      return fresh;
    } catch {return await store.match(event.request)||Response.error();}
  })());
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window'});
    const app=windows.find(c=>c.url.startsWith(base));
    if(app){await app.focus();app.postMessage('open-inbox');}
    else await self.clients.openWindow(new URL('#inbox',base).href);
  })());
});

self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('X-Stage TimeFlow',{
    body:'บันทึกการสแกนแล้ว แตะเพื่อตรวจสอบเวลาของฉัน',
    icon:new URL('assets/icon-192.png',base).href,
    lang:'th'
  }));
});

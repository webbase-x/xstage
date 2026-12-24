// Only cache this app's static files. No RPC, account data or shared parent caches.
const base = self.registration.scope;
const prefix = 'timeflow-' + new URL(base).pathname + '-';
const cacheKey = prefix+'1.14.1';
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
  event.waitUntil((async()=>{
    let name='';
    try{
      const cacheName='timeflow-personal-'+new URL(base).pathname;
      if(await caches.has(cacheName)){
        const cache=await caches.open(cacheName);
        const detail=await (await cache.match(new URL('personal-notification',base))).json();
        const sub=await self.registration.pushManager.getSubscription();
        const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sub.endpoint)))).join('-');
        if(detail.id===id)name=detail.name||'';
      }
    }catch{}
    const stamp=new Date().toLocaleString('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
    await self.registration.showNotification('ลงเวลาสำเร็จ',{
      body:(name?name+'\n':'')+'แจ้งเมื่อ '+stamp+' น.\nแตะเพื่อดูเวลาสแกนจริง',
      icon:new URL('assets/icon-192.png',base).href,lang:'th'
    });
  })());
});

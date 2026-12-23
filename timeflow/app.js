import {rpc,pushDevice} from './api.js';
import {dayRecord,dayEditor,dayCommand} from './day.js';
import {defaults,period,preview,toggleScale,printReport} from './reports.js';
import {mountCalendars} from './buddhist.js';
import {configForm,configInput} from './settings.js';
import {icon} from './icons.js';
import {escape as e,today,thai,shift,monthBounds,parseMapping,csv,unread,news,isActive} from './logic.js';
import {btn,circular,options,navigation,content,manager,admin,notifications,titleFor,exportRows,roles,canOpen,scanHistory} from './views.js';

// Pages cannot send the legacy host's X-Frame-Options header.
if(window.self!==window.top){
  document.body.replaceChildren();
  throw new Error('โปรดเปิด TimeFlow โดยตรงในเบราว์เซอร์');
}
const $=selector=>document.querySelector(selector);
const modal=$('#modal');
const originalTitle=document.title;
const directPages=['report','access','gaps','settings','device'];
const prefix='xstage.timeflow.';
function pref(key,value,tab=false){
  try {
    const storage=tab?sessionStorage:localStorage;
    if(value===undefined)return storage.getItem(prefix+key);
    if(value===null)storage.removeItem(prefix+key);
    else storage.setItem(prefix+key,value);
  } catch { return null; }
}
const initial=()=>({page:'home',day:today(),month:today().slice(0,7),range:monthBounds(today().slice(0,7)),q:'',filter:''});
let s=initial(), token=pref('session'), data=null, requestId=0, busy=false;
let installEvent, toastId, hubRevision, managed, saving=false;
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
function tick(){
  const now=new Date(), t=thai(now,'clock');
  $('#hours').textContent=t.slice(0,5);
  $('#seconds').textContent=t.slice(5);
  $('#calendar').textContent=thai(now,'full');
  $('#year').textContent=today(now).slice(0,4);
}
tick();setInterval(()=>{if(!data&&!document.hidden)tick();},1000);
function loginDefaults(){
  $('#login').reset();
  $('#password').type='password';
  const eye=$('[data-act="reveal"]');
  eye.innerHTML=icon('eye');eye.setAttribute('aria-label','แสดงรหัสผ่าน');
  const saved=pref('pid');
  if(saved){$('#pid').value=saved;$('#remember').checked=true;}
}
loginDefaults();
$('#login').inert=false;
function toast(text){
  clearTimeout(toastId);
  $('#toast').textContent=text;$('#toast').hidden=false;
  toastId=setTimeout(()=>$('#toast').hidden=true,4500);
}
function message(id,text){
  const el=$(id);
  if(el){el.textContent=text;el.hidden=!text;}
}
function open(title,body,id=''){
  modal.innerHTML='<div class="head"><h2 id="modal-title">'+e(title)+'</h2>'+circular('close','close','ปิด')+'</div><div class="body">'+body+'<div role="alert" class="error" id="modal-error" hidden></div></div>';
  if(id!=='manage')managed=undefined;
  modal.dataset.view=id;
  mountCalendars(modal);
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function close(){managed=undefined;if(modal.open)modal.close();}
modal.addEventListener('close',()=>{if(!modal.open){modal.replaceChildren();if(!scannerRoute)hubRevision=undefined;managed=undefined;}});
function form(id,fields,save='บันทึก'){
  return '<form id="'+id+'">'+fields+'<div class="buttons">'+btn('close','ยกเลิก')+'<button type="submit" class="button primary">'+e(save)+'</button></div></form>';
}
const field=(label,key,value='',type='text',attrs='')=>'<label for="f-'+key+'">'+e(label)+'</label><input id="f-'+key+'" name="'+key+'" type="'+type+'" value="'+e(value)+'" '+attrs+'>';
function off(reason=''){
  resetScanner();
  requestId++;busy=false;
  token=null;data=null;s=initial();
  pref('session',null);
  document.querySelector('dialog.be-dialog[open]')?.close?.();
  close();loginDefaults();tick();
  $('#desk').hidden=$('#private-actions').hidden=true;
  $('#public-actions').hidden=$('#welcome').hidden=false;
  $('#nav').replaceChildren();$('#content').replaceChildren();preview($('#content'));
  $('#avatar').textContent='';$('#toast').hidden=true;
  document.title=originalTitle;
  message('#login-error',reason);
}
function fail(error){
  if(error.code==='navigated')return;
  if(!modal.open&&$('#scanner-error')&&error.code!=='expired'){
    message('#scanner-error',error.message);$('#scanner-error').scrollIntoView({block:'nearest'});return;
  }
  if(error.code==='expired'){off(error.message);return;}
  if(modal.open){
    message('#modal-error',error.message);
    $('#modal-error')?.scrollIntoView({block:'nearest'});
  }else if(data)message('#warning',error.message);
  else message('#login-error',error.message);
}
function tabState(){
  $('#desk').hidden=$('#private-actions').hidden=!data;
  $('#welcome').hidden=$('#public-actions').hidden=Boolean(data);
  $('#avatar').textContent=data.me.name?.trim()[0]||'T';
  $('#avatar').title=data.me.name||data.me.pid;
  $('#nav').innerHTML=navigation(data,s.page);
}
function render(){
  if(scannerRoute&&s.page==='device'&&admin(data))return;
  const root=$('#content');
  root.innerHTML=content(data,s);
  mountCalendars(root);
  preview(root);
}
function badge(){
  const n=unread(data).length;
  $('#count').hidden=n===0;$('#count').textContent=n;
  document.title=(n?'('+n+') ':'')+originalTitle;
  if(modal.open&&modal.dataset.view==='bell'){
    $('#inbox').innerHTML=notifications(data);
    $('#modal [data-act="read"]').disabled=!n;
  }
  if(modal.open&&modal.dataset.view==='scans')$('#scan-history').innerHTML=scanHistory(data,s);
}
function wantNative(){
  return 'Notification' in window&&Notification.permission==='granted'&&pref('notify.'+data.me.pid)==='1';
}
async function alertActivity(previous){
  const recent=news(previous,data);
  if(!previous)return;
  let text='';
  if(recent.length)text=recent.length>1?'มี '+recent.length+' การแจ้งเตือนใหม่':titleFor(recent[0]);
  if(previous.hub?.online!==data.hub?.online&&admin(data))text=data.hub?.online?'เครื่องสแกนกลับมาออนไลน์':'ไม่ได้รับสัญญาณเครื่องสแกน';
  if(!text)return;
  toast(text);
  if(wantNative()&&pref('pushOwner')!==data.me.pid&&'serviceWorker' in navigator){
    try {
      const reg=await navigator.serviceWorker.getRegistration('./');
      if(reg?.scope!==new URL('./',location.href).href)return;
      await reg.showNotification('X-Stage TimeFlow',{body:'มีข้อมูลลงเวลา การลา หรือสถานะเครื่องใหม่ เปิดแอปเพื่อตรวจสอบ',tag:'timeflow',icon:'./assets/icon-192.png'});
    } catch { /* The in-app inbox works independently. */ }
  }
}
function bounds(state){
  switch(state.page){
    case 'history':return monthBounds(state.month);
    case 'report':return state.range;
    case 'home':return [state.day,state.day];
    default:return [today(),today()];
  }
}
async function load(patch={},automatic=false){
  if(!token||automatic&&(busy||document.hidden||$('dialog.be-dialog[open]')?.open===true||modal.open&&!['bell','scans'].includes(modal.dataset.view)))return false;
  // Keep the board associated with the open editor until it is closed.
  if(automatic&&$('#content').contains(document.activeElement)&&document.activeElement.matches('input:not(#search),select'))return false;
  const id=++requestId;
  const pending={...s,...patch};
  const [from,to]=bounds(pending);
  const pulse=automatic&&!['home','history','device'].includes(pending.page);
  busy=true;
  $('#private-actions [data-act="refresh"]').classList.add('spinning');
  try{
    const res=await rpc(pulse?'pulse':'board',{from,to,view:pending.page,scope:pending.page==='history'?'self':'team',device:pending.page==='device'},token);
    if(id!==requestId)return false;
    const previous=data;
    // Keep the notification destination through login and history.replaceState.
    const openInbox=!previous&&location.hash==='#inbox';
    if(previous&&previous.me.level!==res.me.level){off('สิทธิ์เปลี่ยนแปลง กรุณาเข้าสู่ระบบใหม่');return false;}
    if(!previous){close();loginDefaults();}
    if(pulse){
      data={...data,...res};
    }else{
      if(!canOpen(res,pending.page))return go('home');
      data=res;
      if(!previous && pref('pushOwner') && pref('pushOwner')!==res.me.pid) stopPush(null).catch(()=>{});
      s={...s,...patch,sync:new Date()};
      if(!previous){
        const page=location.hash.slice(1);
        if(directPages.includes(page)&&canOpen(res,page)){
          if(page!=='report'){tabState();render();return go(page);}
          s={...s,page,ready:false,report:defaults(res.today),range:[res.today,res.today]};
        }
      }
      if(window.history?.replaceState){
        const hash=directPages.includes(s.page)?'#'+s.page:'';
        if(location.hash!==hash)window.history.replaceState(null,'',location.pathname+location.search+hash);
      }
      if(s.page==='home'&&!manager(data)&&s.day!==res.today)return load({day:res.today});
      if(!automatic||!previous)tabState();
      if(!automatic||!$('#content').contains(document.activeElement)||document.activeElement.tagName==='BUTTON')render();
      else if(document.activeElement.id==='search')updateResults();
    }
    badge();alertActivity(previous);
    if(openInbox)bell();
    message('#warning','');message('#login-error','');
    if(patch.page)window.scrollTo(0,0);
    return true;
  }catch(error){
    if(id!==requestId)return false;
    if(error.code==='forbidden'&&data){off('สิทธิ์เข้าถึงหน้านี้เปลี่ยนแล้ว กรุณาเข้าสู่ระบบใหม่');return false;}
    if(error.code==='expired')off(error.message);
    else if(!data)off(error.message);
    else{
      message('#warning',error.message+' · กำลังแสดงข้อมูลที่โหลดครั้งล่าสุด');
      if(!automatic)render();
    }
    return false;
  }finally{
    if(id===requestId){
      busy=false;$('#private-actions [data-act="refresh"]').classList.remove('spinning');
    }
  }
}
async function login(p){
  const response=await rpc('login',p,null);
  if(!response.token)throw new Error('เข้าสู่ระบบไม่ได้');
  token=response.token;
  pref('session',token);
  pref('pid',$('#remember').checked?p.pid:null);
  $('#password').value='';
  close();s=initial();
  await load();
  if(data&&token===response.token&&!modal.open)askFirstPush();
}
function go(page,patch={}){
  resetScanner();
  if(!data||!canOpen(data,page))return toast('ไม่มีสิทธิ์เข้าถึงหน้านี้');
  close();
  const now=today();
  return load({page,q:'',filter:page==='people'?'active':'',day:now,month:now.slice(0,7),ack:false,
    ...(page==='report'?{range:[now,now],report:defaults(now),ready:false}:{}),...patch});
}
function automatic(){
  const rollover=data&&s.page==='home'&&s.day===data.today&&s.day!==today();
  load(rollover?{day:today()}:{},true);
}
setInterval(automatic,20000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();automatic();}});
window.addEventListener('online',automatic);
window.addEventListener('hashchange',()=>{
  if(!data)return;
  const page=location.hash.slice(1);
  if(directPages.includes(page))go(canOpen(data,page)?page:'home');
  else if(!page)go('home');
});
window.addEventListener('pageshow',evt=>{if(evt.persisted&&data)load();});
window.addEventListener('offline',()=>{if(data)message('#warning','ออฟไลน์ · กำลังแสดงข้อมูลล่าสุดที่โหลดไว้');});
const appMode=window.matchMedia?.('(display-mode: standalone)');
let justInstalled=false;
function installed(){return !!(appMode?.matches||navigator.standalone||justInstalled||pref('installed')==='1');}
function syncInstall(){
  if(appMode?.matches||navigator.standalone||justInstalled)pref('installed','1');
  document.querySelectorAll('[data-act="install"]').forEach(el=>{el.hidden=installed();});
}
window.addEventListener('beforeinstallprompt',evt=>{
  evt.preventDefault();
  installEvent=evt;
  justInstalled=false;
  pref('installed',null);
  syncInstall();
});
window.addEventListener('appinstalled',()=>{
  installEvent=null;
  justInstalled=true;
  syncInstall();
  toast('ติดตั้ง TimeFlow แล้ว');
});
window.addEventListener('pageshow',syncInstall);
window.addEventListener('storage',syncInstall);
appMode?.addEventListener?.('change',syncInstall);
syncInstall();
async function install(){
  if(installed())return open('TimeFlow','<p>คุณกำลังใช้งานแอปที่ติดตั้งแล้ว</p>');
  if(installEvent){
    const prompt=installEvent;installEvent=null;
    await prompt.prompt();await prompt.userChoice;return;
  }
  open('ติดตั้ง X-Stage TimeFlow','<h3>iPhone หรือ iPad</h3><p>เปิดหน้านี้ใน Safari แตะปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”</p><h3>Android หรือคอมพิวเตอร์</h3><p>เปิดเมนูใน Chrome หรือ Edge เลือก “ติดตั้งแอป” หรือ “เพิ่มไปยังหน้าจอหลัก” หากไม่มีตัวเลือกนี้ ให้บันทึกหน้านี้เป็นรายการโปรด</p>');
}
function activate(){
  open('เปิดใช้งานบัญชี','<p>ขอรหัสใช้ครั้งเดียวจากผู้ดูแลระบบ ใช้ได้ 15 นาที รหัสผ่านที่ตั้งใช้สำหรับ TimeFlow เท่านั้น</p>'+
    form('activate',field('รหัสบุคลากร','pid',$('#pid').value,'text','inputmode="numeric" maxlength="5" pattern="[0-9]{5}" required autocomplete="username"')+
    field('รหัสเปิดใช้งาน','invite','','text','required autocomplete="one-time-code" maxlength="24" autocapitalize="off"')+
    field('รหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร','password','','password','required minlength="8" autocomplete="new-password"')+
    field('ยืนยันรหัสผ่าน','confirm','','password','required minlength="8" autocomplete="new-password"'),'เปิดใช้งาน'));
}
function profile(){
  open('บัญชีของฉัน','<h3>'+e(data.me.name)+'</h3><p>'+e(data.me.pid)+' · '+roles(data.me.level)+'</p><p>'+e(data.cfg.school_name)+'</p>'+
    '<div class="stack">'+(admin(data)?btn('go','ตั้งค่าระบบ','gear','quiet','data-page="settings"')+btn('go','จัดการสิทธิ์','lock','','data-page="access"'):'')+btn('bell','ตั้งค่าการแจ้งเตือน','bell')+(installed()?'':btn('install','ติดตั้งแอป','install'))+btn('help','วิธีใช้งาน','help')+btn('logout','ออกจากระบบ','exit','danger')+'</div>');
}
async function pushRegistration(){
  const reg=await navigator.serviceWorker.ready;
  if(reg.scope!==new URL('./',location.href).href||!reg.pushManager)throw Error();
  return reg;
}
async function stopPush(session){
  await clearDetail().catch(()=>{});
  const reg=await pushRegistration();
  const sub=await reg.pushManager.getSubscription();
  if(sub){
    let removed=false;
    try{if(session){await pushDevice(session,sub.endpoint,false);removed=true;}}catch{}
    try{if(!await sub.unsubscribe()&&!removed)throw Error();}catch(err){if(!removed)throw err;}
  }
  pref('pushOwner',null);
}
const detailCache='timeflow-personal-'+location.pathname.replace(/index\.html$/,'');
async function clearDetail(){await caches.delete(detailCache);}
async function setDetail(el){
  const session=token;
  try{
    await clearDetail();
    if(el.checked){
      const reg=await pushRegistration(), sub=await reg.pushManager.getSubscription();
      if(!sub||session!==token||!data||pref('pushOwner')!==data.me.pid)throw Error();
      const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sub.endpoint)))).join('-');
      if(session!==token)throw Error();
      const cache=await caches.open(detailCache);
      await cache.put(new URL('personal-notification',reg.scope),new Response(JSON.stringify({name:data.me.name,id})));
      if(session!==token)await clearDetail();
    }
  }catch{el.checked=false;toast('บันทึกการแสดงชื่อไม่สำเร็จ');}
}
function askFirstPush(){
  const pid=data.me.pid;
  if(pref('pushChoice.'+pid)||pref('pushOwner')===pid||pref('firstPush.'+pid)||
    !('serviceWorker' in navigator)||!window.Notification||Notification.permission==='denied'||
    !('PushManager' in window||'pushManager' in (window.ServiceWorkerRegistration?.prototype||{})))return;
  open('เปิดแจ้งเตือนการลงเวลาไหม?',
    '<p>เมื่อสแกนสำเร็จ TimeFlow จะแจ้งเตือนบนเครื่องนี้ แม้ปิดแอปหรือล็อกหน้าจอ</p>'+
    '<p>เปลี่ยนใจได้ที่เมนูกระดิ่ง และเลือกแสดงชื่อบนหน้าจอล็อกได้ที่นั่น</p>'+
    '<input hidden type="checkbox" id="scanPush" checked disabled>'+
    '<p id="pushStatus" role="status">กำลังตรวจสอบอุปกรณ์…</p>'+
    '<div class="stack"><button type="button" class="button" id="confirmPush" data-act="firstEnable" disabled>เปิดแจ้งเตือน</button>'+
    '<button type="button" class="button quiet" id="firstSkip" data-act="firstSkip">ยังไม่เปิด</button></div>','firstPush');
  pref('firstPush.'+pid,'1');
  prepareScanPush();
}
async function prepareScanPush(){
  const el=$('#scanPush'), status=$('#pushStatus'), session=token;
  if(!el)return;
  const timeout=setTimeout(()=>{if(el.disabled&&el.isConnected)status.textContent='ยังเชื่อมระบบแจ้งเตือนไม่ได้ โปรดปิดแอปแล้วเปิดจากไอคอน TimeFlow อีกครั้ง';},12000);
  try{
    const reg=await pushRegistration();
    const sub=await reg.pushManager.getSubscription();
    const result=await pushDevice(session,sub?.endpoint||null,null);
    if(!el.isConnected||token!==session)return;
    const key=result.key;
    const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
    el.pushConfig={reg,bytes};
    const active=!!(sub&&result.registered&&Notification.permission==='granted');
    if(modal.dataset.view==='firstPush'){
      if(active){pref('pushOwner',data.me.pid);pref('pushChoice.'+data.me.pid,'on');close();return;}
      status.textContent=Notification.permission==='default'?'เมื่อเครื่องขอสิทธิ์ ให้เลือก “อนุญาต”':'';
      el.disabled=false;
      $('#confirmPush').disabled=false;
      return;
    }
    el.checked=active||(pref('pushChoice.'+data.me.pid)!=='off'&&Notification.permission!=='denied');
    $('#confirmPush').hidden=active||!el.checked;
    const detail=$('#pushDetail');
    detail.disabled=!active;
    if(active&&window.caches)caches.has(detailCache).then(has=>detail.checked=has).catch(()=>{});
    pref('pushOwner',active?data.me.pid:null);
    status.textContent=active?'ลงทะเบียนเครื่องนี้แล้ว รับแจ้งเตือนได้แม้ปิดแอป':Notification.permission==='denied'?'เปิดสิทธิ์ที่ การตั้งค่า → การแจ้งเตือน → TimeFlow แล้วกลับมาเปิดอีกครั้ง':el.checked?'ยังไม่ได้ลงทะเบียน กดยืนยันแล้วเลือกอนุญาต':'ปิดรับการแจ้งเตือนแล้ว';
    el.disabled=false;
  }catch(err){
    status.textContent=err.code==='expired'?'กรุณาเข้าสู่ระบบอีกครั้ง':'ตรวจสถานะไม่ได้ โปรดตรวจอินเทอร์เน็ตแล้วเปิดกระดิ่งอีกครั้ง';
  }finally{clearTimeout(timeout);}
}
async function scanPush(el){
  const session=token, pid=data.me.pid, on=el.checked, status=$('#pushStatus');
  const confirm=$('#confirmPush');
  confirm.hidden=true;
  el.disabled=true;
  try{
    if(on){
      const {reg,bytes}=el.pushConfig;
      status.textContent='กำลังขอรับแจ้งเตือนจากอุปกรณ์…';
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      if(token!==session){await sub.unsubscribe();return;}
      status.textContent='กำลังลงทะเบียนกับ TimeFlow…';
      const result=await pushDevice(session,sub.endpoint,true);
      if(token!==session){await sub.unsubscribe();return;}
      if(!result.registered)throw Error();
      pref('pushChoice.'+pid,'on');
      pref('pushOwner',pid);
      if($('#pushDetail'))$('#pushDetail').disabled=false;
      status.textContent='ลงทะเบียนเครื่องนี้แล้ว รับแจ้งเตือนได้แม้ปิดแอป';
    }else{
      await stopPush(session);
      pref('pushChoice.'+pid,'off');
      if($('#pushDetail')){$('#pushDetail').disabled=true;$('#pushDetail').checked=false;}
      status.textContent='ปิดรับการแจ้งเตือนแล้ว';
    }
  }catch(err){
    el.checked=!on;
    status.textContent=Notification.permission==='denied'?'เปิดสิทธิ์ที่ การตั้งค่า → การแจ้งเตือน → TimeFlow แล้วลองอีกครั้ง':err.code==='expired'?'กรุณาเข้าสู่ระบบใหม่':err.code?'เซิร์ฟเวอร์ลงทะเบียนไม่สำเร็จ ('+err.code+') โปรดลองอีกครั้ง':'อุปกรณ์ไม่อนุญาตให้ลงทะเบียน ('+err.name+') เปิดจากไอคอนบนหน้าจอโฮมแล้วลองอีกครั้ง';
  }finally{el.disabled=false;}
}
function bell(){
  const enabled=wantNative();
  const optIn='Notification' in window&&'serviceWorker' in navigator;
  const canPush=optIn&&('PushManager' in window||'pushManager' in (window.ServiceWorkerRegistration?.prototype||{}));
  open('การแจ้งเตือน','<p>รายการล่าสุดใน 7 วัน อัปเดตขณะเปิดแอป และตรวจอีกครั้งเมื่อกลับเข้ามา</p>'+
    (canPush?'<label class="option"><input type="checkbox" id="scanPush" disabled>แจ้งเมื่อฉันสแกน แม้ล็อกหน้าจอหรือปิดแอป</label><p id="pushStatus" role="status">กำลังตรวจการลงทะเบียน…</p><button type="button" class="button" id="confirmPush" data-act="confirmPush" hidden>ยืนยันเปิดแจ้งเตือน</button><label class="option"><input type="checkbox" id="pushDetail" disabled>แสดงชื่อ–นามสกุลบนหน้าจอล็อก</label><p>บันทึกชื่อไว้ในเบราว์เซอร์ของเครื่องนี้จนกว่าจะปิดหรือออกจากระบบ ใช้เฉพาะเครื่องส่วนตัว</p>':'<p>บน iPhone/iPad ให้เปิดผ่าน Safari เลือกแชร์ → เพิ่มไปยังหน้าจอโฮม แล้วเปิดจากไอคอนเพื่อรับแจ้งเตือน</p>')+
    (optIn&&!canPush?'<label class="option"><input type="checkbox" id="notify" '+(enabled?'checked':'')+'>แจ้งบนอุปกรณ์นี้ขณะเปิดแอป</label>':'')+
    '<div class="row inbox-tools"><small>สูงสุด 60 รายการ</small>'+btn('read','อ่านทั้งหมด','check','quiet',unread(data).length?'':'disabled')+
    '</div><div id="inbox">'+notifications(data)+'</div>','bell');
  prepareScanPush();
}
async function mark(ids){
  if(!ids.length||!data)return;
  const userToken=token;
  const result=await rpc('read',{ids},userToken);
  if(userToken!==token)return;
  data.seen=result.seen;badge();
  if(!manager(data)&&s.page==='home')render();
}
async function notice(id){
  const row=data.feed.find(x=>x.id===id);
  if(!row)return;
  if(!data.seen.includes(id))await mark([id]);
  close();
  const date=row.at.slice(0,10);
  if(manager(data))return go('home',{day:date,q:row.pid});
  return go('history',{month:date.slice(0,7)});
}
function exportCSV(){
  const matrix=exportRows(data,s);
  if(matrix.length<2)return toast('ไม่พบข้อมูลที่จะส่งออก');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([csv(matrix)],{type:'text/csv;charset=utf-8'}));
  link.download='TimeFlow-'+s.page+'-'+data.from+(data.to!==data.from?'_'+data.to:'')+'.csv';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function manageDay(pid,date){
  const row=dayRecord(data,s.page,pid,date);
  open('จัดการการลงเวลา',dayEditor(row),'manage');
  managed=row;
}
function pickDay(){
  if(!manager(data)||s.page!=='history')return;
  const day=data.today.slice(0,7)===s.month?data.today:data.from;
  open('จัดการวันที่',form('pick-day',field('เลือกวันที่ของฉัน','date',day,'date','required'),'ถัดไป'));
}
function dayMode(time){
  if(!managed||!admin(data)||!managed.mayTime||modal.dataset.view!=='manage')return;
  $('#annotation').hidden=time;
  $('#time').hidden=!time;
  $('#modal [data-act="edit-note"]').setAttribute('aria-pressed',String(!time));
  $('#modal [data-act="edit-time"]').setAttribute('aria-pressed',String(time));
  message('#modal-error','');
}
function editLeave(id){
  if(!manager(data))return toast('ไม่มีสิทธิ์จัดการการลา');
  const leave=data.leaves.find(x=>x.id===id);
  const types=(data.cfg.leave_types||'').split(',').map(x=>x.trim()).filter(Boolean);
  const date=leave?.date||(s.page==='history'?data.today.slice(0,7)===s.month?data.today:data.from:s.day);
  const ownOnly=s.page==='history';
  const list=data.people.filter(p=>!leave&&(ownOnly?p.pid===data.me.pid:true)||leave&&p.pid===leave.pid)
    .map(p=>[p.pid,p.pid+' · '+p.name]);
  const fixedPid=leave?.pid||(ownOnly?data.me.pid:'');
  open(leave?'ตรวจสอบการลา':'บันทึกการลา',form('leave',
    '<label for="leave-pid">บุคลากร</label><select required id="leave-pid" name="pid" '+(leave||ownOnly?'disabled':'')+'>'+
    options([['','เลือกรายชื่อ'],...list],fixedPid)+'</select>'+
    field('วันที่','date',date,'date','required '+(leave?'readonly':''))+
    '<label for="category">ประเภท</label><select required id="category" name="type">'+options([['','เลือกประเภท'],...types.map(t=>[t,t])],leave?.type)+
    '</select><p class="note">รายการนี้จะบันทึกในทะเบียนการลาในสถานะอนุมัติแล้ว</p>','บันทึกและอนุมัติ'));
  modal.dataset.leave=leave?.id||'';modal.dataset.version=leave?.version||'';modal.dataset.pid=fixedPid;
}
function editPerson(pid){
  const p=data.people.find(x=>x.pid===pid);
  const types=[...new Set(data.people.map(x=>x.type).filter(Boolean))];
  open(p?'แก้ไขข้อมูลบุคลากร':'เพิ่มบุคลากร',form('person',
    field('รหัสบุคลากร','pid',p?.pid,'text','required inputmode="numeric" pattern="[0-9]{5}" maxlength="5" '+(p?'readonly':''))+
    field('ชื่อและนามสกุล','name',p?.name,'text','required minlength="2" maxlength="100"')+
    field('ประเภทบุคลากร','type',p?.type,'text','list="types" required maxlength="240"')+
    '<datalist id="types">'+options(types.map(t=>[t,t]))+'</datalist>'+
    '<div class="grid2"><div>'+field('วันเริ่มงาน','start',p?.start||data.today,'date','required')+'</div><div>'+
    field('วันสิ้นสุด (ถ้ามี)','end',p?.end||'','date')+'</div></div>')+
    (p&&p.pid!==data.me.pid?'<hr><div class="stack">'+btn('role','เปลี่ยนระดับสิทธิ์ · ระดับ '+e(p.level??3),'lock','quiet','data-pid="'+e(pid)+'"'):'')+
    (p&&p.pid!==data.me.pid&&p.level===3&&isActive(p,data.today)?btn('invite','ออกรหัสเปิดใช้ให้บุคลากร','lock','quiet','data-pid="'+e(pid)+'"'):'')+(p&&p.pid!==data.me.pid?'</div>':''));
  modal.dataset.pid=p?.pid||'';
}
function editRole(pid){
  if(!admin(data)||pid===data.me.pid)return;
  const person=data.people.find(x=>x.pid===pid);
  open('เปลี่ยนระดับสิทธิ์','<h3>'+e(person.name)+'</h3><p>รหัส '+e(pid)+' · ปัจจุบันระดับ '+e(person.level)+' '+roles(person.level)+'</p>'+
    form('role','<label for="level">ระดับสิทธิ์ใหม่</label><select id="level" name="level" required>'+
    options([['','เลือกระดับ'],...[1,2,3].filter(v=>v!==person.level).map(v=>[v,v+' · '+roles(v)])],'')+'</select>'+
    '<p class="note">ระดับ 1 จัดการได้ทุกหน้า ระดับ 2 ดูรายงานและจัดการลา ระดับ 3 ดูเฉพาะข้อมูลตนเอง</p>'+
    '<label class="option"><input type="checkbox" required>ยืนยันการเปลี่ยนระดับสิทธิ์ บัญชีนี้จะต้องเข้าสู่ TimeFlow ใหม่</label>','ยืนยันการเปลี่ยนระดับ'));
  modal.dataset.pid=pid;modal.dataset.before=person.level;
}
function revoke(pid){
  if(!admin(data))return;
  const p=data.people.find(x=>x.pid===pid);
  open('ถอนสิทธิ์การเข้าถึง','<h3>'+e(p?.name||pid)+'</h3><p>ถอนสิทธิ์รายบุคคลสำหรับหน้า “ผู้ไม่มีข้อมูลการลงเวลา” ใน TimeFlow</p>'+
    form('revoke','','ถอนสิทธิ์'));
  modal.dataset.pid=pid;
}
function invite(pid){
  const p=data.people.find(x=>x.pid===pid);
  open('ออกรหัสใช้ครั้งเดียว','<h3>'+e(p.name)+'</h3><p>รหัสบุคลากร '+e(pid)+'</p><p>ตรวจสอบตัวตนก่อนออกรหัส ส่งให้เจ้าของบัญชีโดยตรง เมื่อใช้รหัสแล้ว รหัสผ่าน TimeFlow เดิมและเซสชันเดิมของบัญชีนี้จะสิ้นผล ใช้ได้เฉพาะบัญชีบุคลากรทั่วไป</p>'+
    form('invite','','ออกรหัส'));
  modal.dataset.pid=pid;
}
function editConfig(section){
  const {title,html}=configForm(data,section);
  open(title,form('config',html+'<p class="note">บันทึกหมวดนี้ของ TimeFlow</p>','บันทึกการตั้งค่า'),'config');
  modal.dataset.section=section;
}
const deviceOptions={"VOLUME":["ระดับเสียง",0,100],"KeyPadBeep":["เสียงปุ่มกด",0,1],"IdleMinute":["พักหน้าจอ (นาที) · 0 ปิด",0,999],"AlarmReRec":["ช่วงป้องกันสแกนซ้ำ (นาที)",1,255],"AlarmAttLog":["เตือนเมื่อเหลือที่เก็บ (รายการ) · 0 ปิด",0,9999]};
const deviceMenus=[
 ['users','จัดการผู้ใช้','User Mgt.',23,[
 ['New User','เพิ่มผู้ใช้','กำหนด ID ที่ไม่ซ้ำ ชื่อ แผนก สิทธิ์ และวิธียืนยันตัวตน ลงทะเบียนใบหน้าหรือนิ้วที่เครื่อง'],
 ['All Users','ค้นหาและแก้ไข','ค้นหาด้วย ID หรือชื่อ เลือก Edit เพื่อแก้ข้อมูล หรือ Delete เฉพาะรายการที่ต้องการ ตรวจสอบ ID ก่อนลบ'],
 ['Display Style','รูปแบบรายชื่อ','เลือกรูปแบบที่ต้องการให้แสดงในรายการผู้ใช้']]],
 ['lock','สิทธิ์ผู้ใช้งาน','User Role',29,[
 ['User Defined Role','กำหนดบทบาท','ลงทะเบียน Super Admin บนเครื่องก่อน เปิดบทบาท ตั้งชื่อ แล้วเลือกเมนูย่อยใน Define User Role'],
 ['User Mgt. › All Users › Edit','มอบสิทธิ์','เลือก User Role ในข้อมูลผู้ใช้ สิทธิ์นี้แยกจากระดับบัญชี TimeFlow']]],
 ['device','การเชื่อมต่อ','COMM.',31,[
 ['Ethernet','เครือข่ายสาย LAN','ตรวจ IP, Subnet Mask, Gateway, DNS, DHCP และ TCP COMM. Port'],
 ['PC Connection','เชื่อมต่อคอมพิวเตอร์','ตรวจ Device ID และ Comm Key เก็บรหัสไว้ที่เครื่อง'],
 ['Wireless Network','Wi-Fi','เลือกเครือข่ายและตรวจสัญญาณ ตั้ง IP อัตโนมัติหรือกำหนดเอง'],
 ['Cloud Server Setting','Cloud ADMS','ตรวจชื่อโดเมน ที่อยู่ พอร์ต Proxy และ HTTPS การเปลี่ยนปลายทางอาจตัดการเชื่อมต่อกับ TimeFlow'],
 ['Network Diagnosis','ตรวจเครือข่าย','ตรวจการเชื่อมต่อจากเครื่อง แล้วเทียบเวลาติดต่อล่าสุดกับแอป']]],
 ['gear','ระบบ','System',37,[
 ['Date Time','วันที่และเวลา','เทียบกับเวลาไทยด้านบน ตรวจรูปแบบวันที่และการแสดง 24 ชั่วโมง'],
 ['Attendance','การลงเวลา','ตั้งช่วงกันสแกนซ้ำ เตือนพื้นที่ใกล้เต็ม การลบแบบวนรอบ เวลาแสดงผลยืนยัน และช่วงเปรียบเทียบใบหน้า',['AlarmReRec','AlarmAttLog']],
 ['Face','ใบหน้า','ตรวจเกณฑ์ 1:1 และ 1:N การลงทะเบียน มุมหน้า คุณภาพภาพ ขนาดใบหน้า LED ความไว การตรวจจับใบหน้าจริง และ NIR'],
 ['Fingerprint','ลายนิ้วมือ','ตรวจเกณฑ์ 1:1 และ 1:N ความไวเซนเซอร์ จำนวนครั้งลองใหม่ และภาพลายนิ้วมือ'],
 ['Reset','คืนค่าโรงงาน','สำรองข้อมูลและบันทึกการตั้งค่าเครือข่ายก่อนดำเนินการที่เครื่อง'],
 ['USB Upgrade','ปรับปรุงเฟิร์มแวร์','ใช้ไฟล์สำหรับรุ่นย่อยที่ผู้ผลิตรับรอง และตรวจเวอร์ชันก่อนอัปเกรด']]],
 ['bell','ปรับแต่ง','Personalize',43,[
 ['User Interface','หน้าจอและภาษา','เลือกภาพพื้นหลัง ภาษา เวลาปิดเมนู ภาพสไลด์ พักหน้าจอ และหน้าหลัก',['IdleMinute']],
 ['Voice','เสียง','ตรวจเสียงพูด เสียงกดปุ่ม และระดับเสียง',['VOLUME','KeyPadBeep']],
 ['Bell Schedules','เสียงกริ่ง','เพิ่มตาราง ระบุเวลา วันที่ทำซ้ำ เสียง และสถานะเปิดใช้งาน'],
 ['Punch State Options','สถานะการลงเวลา','เลือกโหมดปิด เลือกเอง อัตโนมัติ หรือใช้ร่วมกัน ตรวจเวลารอเลือกสถานะ'],
 ['Shortcut Key Mappings','ปุ่มลัด','เลือกปุ่ม กำหนดหน้าที่และเวลาสลับสถานะอัตโนมัติ']]],
 ['file','จัดการข้อมูล','Data Mgt.',49,[['Delete Data','ลบข้อมูล','เลือกข้อมูลลงเวลาและช่วงวัน ข้อมูลทั้งหมด สิทธิ์ผู้ดูแล ภาพพื้นหลัง หรือภาพพักหน้าจอ สำรองและตรวจสอบข้อมูลก่อนลบทุกครั้ง']]],
 ['school','แผนก','Department',51,[['Add Department','เพิ่มแผนก','กำหนดชื่อและรหัสแผนก'],['All Departments','แก้ไขหรือลบ','ตรวจบุคลากรและตารางงานที่ผูกไว้ก่อนเปลี่ยนแผนก']]],
 ['calendar','กะการทำงาน','Shift Set',55,[['Attendance Rule','กฎการลงเวลา','กำหนดวิธีคำนวณสายและกลับก่อนเวลา รวมถึงประเภทตาราง'],['Shift Setting','กำหนดกะ','ระบุเวลาเริ่มและเลิกงานแต่ละช่วง'],['Schedule','จัดตาราง','จัดกะตามแผนกหรือบุคคล ตรวจวันเริ่มใช้ก่อนบันทึก']]],
 ['report','รายงาน','Report',63,[['Download Att. Report','รายงานลงเวลา','เสียบ USB และเลือกช่วงวันที่ต้องการ'],['Download Att. Setting Report','ส่งออกการตั้งค่า','เก็บไฟล์เดิมก่อนแก้กะหรือตารางงาน'],['Upload Att. Setting Report','นำเข้าการตั้งค่า','ตรวจรหัสและช่วงวันในไฟล์ก่อนนำเข้าด้วย USB'],['Setting','ตัวเลือกรายงาน','ตรวจการแยกหมายเลขเครื่องและรายงานบัตร']]],
 ['lock','ควบคุมประตู','Access Control',69,[['Access Control Options','ตัวเลือกประตู','ตรวจเวลาหน่วงกลอน ชนิดและเวลาหน่วงเซนเซอร์ เวลาหน่วงเตือน และเสียงเตือน เฉพาะเครื่องที่ติดตั้งอุปกรณ์']]],
 ['install','จัดการ USB','USB Manager',71,[['Download','ดาวน์โหลด','เลือกข้อมูลลงเวลาหรือข้อมูลผู้ใช้ เก็บสื่อในที่ปลอดภัย'],['Upload','อัปโหลด','ตรวจไฟล์ภาพพักหน้าจอ ภาพพื้นหลัง หรือข้อมูลผู้ใช้ก่อนนำเข้า'],['Download Options','ตัวเลือกดาวน์โหลด','ตรวจการเข้ารหัสและปิดการลบข้อมูลหลังดาวน์โหลดหากต้องการเก็บข้อมูลเดิม']]],
 ['search','ค้นหาเวลา','Attendance Search',73,[['Attendance Record','ค้นหาที่เครื่อง','ระบุ User ID และช่วงวันที่ แล้วเทียบกับข้อมูลที่ TimeFlow รับไว้']]],
 ['eye','ทดสอบอุปกรณ์','Auto Test',74,[['Test All','ทดสอบทั้งหมด','ทำตามคำแนะนำที่จอเครื่อง'],['Test LCD / Voice / Keyboard','จอ เสียง และปุ่ม','ตรวจสีจอ การเล่นเสียง และการตอบสนองของแต่ละปุ่ม'],['Test Fingerprint Sensor / Face / Clock RTC','เซนเซอร์ กล้อง และนาฬิกา','ตรวจภาพจากเซนเซอร์และกล้อง แล้วทดสอบนาฬิกา RTC']]],
 ['help','ข้อมูลเครื่อง','System Info',75,[['Device Capacity','ความจุ','ตรวจจำนวนผู้ใช้ ผู้ดูแล รหัสผ่าน ลายนิ้วมือ ใบหน้า และบันทึกลงเวลา'],['Device Info','รายละเอียดเครื่อง','ตรวจรุ่น SN, MAC, แพลตฟอร์ม และอัลกอริทึม'],['Firmware Info','เฟิร์มแวร์','ตรวจเวอร์ชันเฟิร์มแวร์และซอฟต์แวร์ของเครื่อง']]]
];
function machineGrid(){
 return '<div class="mb-grid">'+deviceMenus.map(([symbol,title],i)=>btn('mbPage',title,symbol,'mb-tile','data-index="'+i+'"')).join('')+'</div>';
}
const mbBack=()=>btn('mbHome','เมนูเครื่อง','back','quiet');
const mbInfo=c=>'<dl>'+Object.entries(c.info||{}).filter(([k])=>k!=='optionsAt').map(([k,v])=>'<dt>'+e(deviceOptions[k]?.[0]||k)+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>';
let scannerEpoch=0, scannerRoute=null, restoring=false;
const scannerSession=crypto.randomUUID();
function resetScanner(){
  scannerEpoch++;scannerRoute=null;restoring=false;
  selectedSN=undefined;hubRevision=undefined;
}
function scannerScreen(title,body,route){
  if(!data||!admin(data)||s.page!=='device')return;
  const same=JSON.stringify(scannerRoute)===JSON.stringify(route);
  const from=scannerRoute?.page;
  scannerRoute=route;
  if(!restoring&&!same)history.pushState({scannerSession,route,from},'',location.href);
  restoring=false;
  const root=$('#content');
  root.innerHTML='<section id="scanner-page"><div class="title"><button class="button quiet" type="button" data-act="scannerBack">'+icon('back')+'ย้อนกลับ</button><h1 tabindex="-1">'+e(title)+'</h1></div><div class="panel body">'+body+'</div><div id="scanner-error" class="error" role="alert" hidden></div></section>';
  root.querySelectorAll('[data-act="close"]').forEach(b=>b.dataset.act='scannerBack');
  mountCalendars(root);
  root.querySelector('h1').focus({preventScroll:true});
  window.scrollTo(0,0);
}
function scannerBack(){
  if(history.state?.scannerSession===scannerSession)history.back();
  else go('device');
}
window.addEventListener('popstate',async ev=>{
  if(!data||!admin(data)||s.page!=='device'||location.hash!=='#device')return;
  resetScanner();
  if(ev.state?.scannerSession!==scannerSession){render();window.scrollTo(0,0);return;}
  const {page,sn,index,key,pin,kind}=ev.state.route;
  selectedSN=sn;restoring=true;
  const epoch=scannerEpoch;
  try{
    const screens={list:hubLogin,register:registerScanner,menu:mbHome,section:mbPage,
      directory:remotePeople,devicePerson:personOnScanner,remoteTool:remoteTool,edit:mbEdit,records:mbRecords,commands:inspect,config:configure};
    await screens[page]({sn,index,key,pin,kind});
  }catch(error){if(epoch===scannerEpoch){render();fail(error);}}
  finally{if(epoch===scannerEpoch)restoring=false;}
});
function reviewScanner(messageText){
  const f=$('#scanner-page form');
  if(f.querySelector('.scan-confirm input:checked'))return true;
  let block=f.querySelector('.scan-confirm');
  if(!block){
    block=document.createElement('label');
    block.className='option scan-confirm';
    block.innerHTML='<input type="checkbox" required><span></span>';
    f.querySelector('.buttons').before(block);
    f.addEventListener('input',ev=>{if(!block.contains(ev.target))block.remove();},{capture:true});
  }
  block.querySelector('span').textContent=messageText;
  block.querySelector('input').focus();
  block.scrollIntoView({block:'center'});
  return false;
}
async function mbHome({sn=selectedSN}={}){
 const c=await scanner('read',{serial:sn});
 selectedSN=sn;hubRevision=c.revision;
 scannerScreen('เมนูเครื่อง MB10-VL',btn('hub','ทุกเครื่อง','back','quiet')+'<section class="mb-id"><strong>'+e(c.label)+'</strong><p>'+e(c.info?.['รุ่น']||'ยังไม่ได้รับรุ่น')+' · '+e(sn)+'</p><p>'+(c.online?'ออนไลน์':'รอสัญญาณ')+' · วันนี้ '+c.recent+' รายการ</p></section>'+
 '<div class="buttons">'+toolButton('sendnew')+toolButton('auditday')+'</div>'+machineGrid()+
 '<div class="buttons">'+scanBtn('inspect','คำสั่งและประวัติ',sn)+scanBtn('configure','ตั้งค่า TimeFlow',sn)+btn('mbRestart','รีสตาร์ต','refresh','quiet')+'</div>',{page:'menu',sn});
}
function mbOption(c,key){
 const [label,min,max]=deviceOptions[key],v=c.info?.[key];
 const fresh=Date.now()-Date.parse(c.info?.optionsAt)<600000;
 const ready=c.enabled&&c.online&&fresh&&/^\d+$/.test(v)&&+v>=min&&+v<=max;
 return '<div class="mb-row"><strong>'+e(label)+'</strong><p>'+(v==null?'เครื่องยังไม่รายงานค่านี้':'ล่าสุด '+e(v)+' · '+thai(c.info.optionsAt||c.updated,'stamp'))+'</p>'+
 (ready?btn('mbEdit','แก้ไข','edit','quiet','data-key="'+key+'"'):'<small>อ่านข้อมูลใหม่ก่อนแก้ไข หากยังไม่มีค่าให้ตั้งที่เครื่อง</small>')+'</div>';
}
const deviceRoles={0:'ผู้ใช้ทั่วไป',2:'ผู้ลงทะเบียน',6:'ผู้ดูแล',10:'สิทธิ์กำหนดเอง',14:'ผู้ดูแลสูงสุด'};
function scannerCSV(rows,file){
 if(!admin(data)||!rows.length)return;
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));
 link.download='TimeFlow-'+file+'.csv';link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
async function remotePeople({index='0'}={}){
 const sn=selectedSN;
 const c=await scanner('read',{serial:sn});
 const roster=await scanner('users',{serial:sn});
 if(sn!==selectedSN)return;
 hubRevision=c.revision;
 const list=roster.users;
 const writable=roster.complete&&c.enabled&&c.online;
 const label=index==='1'?'สิทธิ์ผู้ใช้งาน':'จัดการผู้ใช้';
 scannerScreen(label,mbBack()+'<div class="mb-id"><strong>'+e(c.label)+'</strong><p>อ่านได้ '+list.length+' จาก '+e(c.info?.['ผู้ใช้']??'—')+' คน · '+(roster.synced?thai(roster.synced,'stamp'):'ยังไม่ได้อ่านรายชื่อ')+'</p></div>'+
 '<div class="buttons">'+(c.enabled?btn('requestRoster','อ่านรายชื่อจากเครื่อง','refresh','primary'):'')+btn('reloadRoster','ดูผลล่าสุด','users')+scanBtn('inspect','ประวัติคำสั่ง',sn)+'</div>'+
 '<p id="directory-note" role="status">'+(writable?'ตรวจจำนวนครบแล้ว แก้ชื่อได้เฉพาะผู้ใช้ทั่วไป':'เปิดรับเวลาและอ่านรายชื่อให้ครบก่อนเพิ่มหรือแก้ไข รอเครื่องตอบกลับแล้วกดดูผลล่าสุด')+'</p>'+
 (index==='1'?'<p>สิทธิ์บนเครื่องแยกจากบัญชี TimeFlow หน้านี้ตรวจสอบสิทธิ์ได้ แต่ไม่เปลี่ยนสิทธิ์ผู้ดูแลบนเครื่อง</p>':
 '<div class="buttons">'+(writable?btn('newScannerUser','เพิ่มผู้ใช้','plus','primary'):'')+scanBtn('configure','จับคู่ PIN',sn)+'</div>')+
 '<label for="directory-filter">ค้นหาชื่อ PIN หรือรหัสบุคลากร</label><input id="directory-filter" type="search" placeholder="ค้นหาในรายชื่อที่รับมา">'+
 '<div class="directory-tools"><label>เรียงรายชื่อในแอป<select id="directory-sort"><option value="pin">PIN</option><option value="name">ชื่อ</option><option value="role">สิทธิ์</option></select></label><label>แสดง<select id="directory-view"><option value="all">ทุกคน</option><option value="missing">ยังไม่จับคู่</option><option value="admin">สิทธิ์พิเศษ</option></select></label></div>'+
 '<div id="directory-list"></div>',{page:'directory',sn,index});
 const sort=$('#directory-sort'),filter=$('#directory-filter'),view=$('#directory-view'),root=$('#directory-list');
 sort.value=pref('deviceOrder')||'pin';
 const draw=()=>{
  const term=filter.value.trim().toLowerCase();
  const rows=list.filter(x=>(view.value==='all'||(view.value==='missing'?!x.pid:x.role>0))&&[x.pin,x.name,x.pid,x.person].some(v=>String(v??'').toLowerCase().includes(term)))
  .sort((a,b)=>String(a[sort.value]??'').localeCompare(String(b[sort.value]??''),'th',{numeric:true}));
  root.innerHTML='<p>'+rows.length+' รายการ</p>'+rows.map(x=>'<div class="mb-row"><strong>'+e(x.name||'ไม่มีชื่อ')+'</strong><p>PIN '+e(x.pin)+' · '+e(deviceRoles[x.role]||'ไม่ระบุสิทธิ์')+'<br>'+e(x.pid?x.pid+' '+x.person:'ยังไม่พบในทะเบียน')+'</p>'+
  (writable&&index==='0'&&x.role===0&&/^\d{1,9}$/.test(x.pin)?'<div class="buttons">'+btn('renameScannerUser','แก้ชื่อบนเครื่อง','edit','quiet','data-pin="'+e(x.pin)+'"')+toolButton('enrollfp',x.pin)+toolButton('enrollface',x.pin)+'</div>':'')+'</div>').join('');
 };
 filter.oninput=draw;view.onchange=draw;sort.onchange=()=>{pref('deviceOrder',sort.value);draw()};draw();
}
async function personOnScanner({pin}={}){
 const sn=selectedSN;
 const c=await scanner('read',{serial:sn});
 const directory=await scanner('users',{serial:sn});
 const old=directory.users.find(x=>x.pin===pin);
 if(!directory.complete||!c.enabled||!c.online||(pin&&old?.role!==0))throw Error('กรุณาอ่านรายชื่อใหม่ก่อนบันทึก');
 hubRevision=c.revision;
 scannerScreen(pin?'แก้ชื่อบนเครื่อง':'เพิ่มผู้ใช้ทั่วไป',form(pin?'rename-device-user':'add-device-user',
 '<p>'+e(c.label)+' · '+e(sn)+'</p><p>ใช้รหัสบุคลากรหรือ PIN ที่จับคู่แล้ว ไม่ส่งรหัสผ่าน เลขบัตร ลายนิ้วมือ หรือใบหน้า</p>'+
 '<input type="hidden" name="snapshot" value="'+e(directory.snapshot)+'"><input type="hidden" name="before" value="'+e(old?.name||'')+'">'+
 field('PIN','pin',pin||'','text','required inputmode="numeric" pattern="[0-9]{1,9}" '+(pin?'readonly':''))+
 field('ชื่อที่แสดงบนเครื่อง','name',old?.name||'','text','required maxlength="17"')+
 '<p>ใช้ภาษาไทย อังกฤษ ตัวเลข จุด ขีด และเว้นวรรค รวมไม่เกิน 17 ตัวอักษร การลงทะเบียนชีวมิติต้องใช้ตัวบุคคลที่เครื่อง</p>'+
 field('พิมพ์ SN เพื่อยืนยัน','confirm','','text','required autocomplete="off"'),'ตรวจสอบและส่งคำสั่ง'),{page:'devicePerson',sn,pin});
}
async function requestRoster(){
 const result=await scanner('roster',{serial:selectedSN,revision:hubRevision});
 const note=$('#directory-note');
 if(!note)return;
 note.textContent='กำลังอ่านรายชื่อ #'+result.id+' ระบบจะตรวจผลอัตโนมัติ';
 const epoch=scannerEpoch,sn=selectedSN;
 for(let i=0;i<18;i++){
  await new Promise(resolve=>setTimeout(resolve,4000));
  if(epoch!==scannerEpoch||!note.isConnected||document.hidden)return;
  const x=await scanner('users',{serial:sn});
  if(String(x.snapshot)===String(result.id)&&x.complete)return remotePeople({index:scannerRoute.index});
  if(String(x.snapshot)===String(result.id))note.textContent='อ่านได้ '+x.users.length+' คน กำลังรอผลตอบกลับจากเครื่อง';
 }
 note.textContent='ยังไม่ยืนยันรายชื่อครบ โปรดตรวจประวัติคำสั่งและกดดูผลล่าสุด';
}
const toolLabels={enrollfp:'เริ่มลงทะเบียนนิ้ว',enrollface:'เริ่มลงทะเบียนใบหน้า',sendnew:'ขอรายการใหม่',auditday:'เทียบจำนวนสแกน',resync:'ขอซิงก์เวลาและข้อมูล'};
function toolButton(kind,pin=''){
 return btn('remoteTool',toolLabels[kind],kind==='enrollfp'?'finger':kind==='enrollface'?'user':'refresh','quiet','data-kind="'+kind+'" data-pin="'+e(pin)+'"');
}
async function remoteTool({kind,pin}){
 const sn=selectedSN,c=await scanner('read',{serial:sn});
 if(!c.enabled||!c.online)throw Error('ต้องเปิดรับเวลาและรอให้เครื่องออนไลน์ก่อน');
 if(!Object.hasOwn(toolLabels,kind))return;
 hubRevision=c.revision;
 let fields='<p>'+e(c.label)+' · SN '+e(sn)+'</p>';
 if(kind==='enrollfp'||kind==='enrollface'){
   const roster=await scanner('users',{serial:sn});
   const user=roster.users.find(x=>x.pin===pin&&x.role===0);
   if(!user||!roster.complete)throw Error('ต้องอ่านรายชื่อจากเครื่องใหม่');
   fields+='<div class="mb-row"><strong>'+e(user.name)+' · PIN '+e(pin)+'</strong><p>ให้เจ้าของ PIN อยู่หน้าเครื่องและพร้อมสแกน อุปกรณ์ต้องรองรับคำสั่งนี้ ระบบส่งคำสั่งโดยปิดการเขียนทับข้อมูลเดิม</p></div>'+
    '<input type="hidden" name="snapshot" value="'+roster.snapshot+'"><input type="hidden" name="pin" value="'+e(pin)+'">'+
    (kind==='enrollfp'?field('ช่องลายนิ้วมือที่ว่าง (0–9)','fid','','number','min="0" max="9" required'):'')+
    '<label class="option"><input type="checkbox" required>ตรวจตัวบุคคลและรหัสตรงกันแล้ว</label>';
 }else if(kind==='auditday'){
   fields+=field('วันที่ตรวจสอบ','day',today(),'date','required min="'+c.since+'" max="'+today()+'"')+'<p>เปรียบเทียบจำนวนรายการทั้งวันกับข้อมูลที่รับแล้ว จำนวนเท่ากันยังไม่ยืนยันว่าครบทุกคน</p>';
 }else if(kind==='resync'){
   fields+='<p>ขอให้เครื่องโหลดค่าการส่งข้อมูลใหม่และรับเวลาเซิร์ฟเวอร์เขตไทย เครื่องอาจส่งประวัติซ้ำ ระบบตรวจข้อมูลซ้ำก่อนบันทึก โปรดตรวจเวลาบนจอหลังดำเนินการ</p>';
 }else fields+='<p>ขอให้เครื่องตรวจและส่งข้อมูลใหม่ที่ยังค้างอยู่ ตรวจผลในประวัติคำสั่งและรายการลงเวลา</p>';
 if(!['auditday','sendnew'].includes(kind))fields+=field('พิมพ์ SN เพื่อยืนยัน','confirm','','text','required autocomplete="off"');
 scannerScreen(toolLabels[kind],form('device-tool',fields,'ส่งคำสั่ง'),{page:'remoteTool',sn,kind,pin});
}
async function mbPage({index}){
 if(index==='0'||index==='1')return remotePeople({index});
 const sn=selectedSN,c=await scanner('read',{serial:sn});
 if(sn!==selectedSN)return;
 hubRevision=c.revision;
 const [symbol,title,path,page,rows]=deviceMenus[index];
 let tools='';
 if(index==='2')tools+=scanBtn('configure','การรับข้อมูลของ TimeFlow',sn);
 if(['2','3','5','8','10','11','12','13'].includes(index)){
  tools+='<div class="buttons">'+(['2','3','12'].includes(index)?toolButton('resync'):'')+toolButton('sendnew')+toolButton('auditday')+'</div>';
 }
 if(index==='3')tools+=btn('mbPage','เลือกบุคลากรเพื่อลงทะเบียนใบหน้าหรือนิ้ว','users','wide','data-index="0"');
 if(index==='3')tools+='<p>เวลาไทยขณะเปิดหน้า '+thai(new Date(),'stamp')+' น.</p>';
 if(['5','8','10','11'].includes(index))tools+=btn('mbRecords','ค้นหาข้อมูลที่รับแล้ว','search','primary')+scanBtn('inspect','ขอข้อมูลย้อนหลัง',sn);
 if(['2','12','13'].includes(index))tools+='<p>การเชื่อมต่อ '+(c.online?'ออนไลน์':'รอสัญญาณ')+' · เครื่องรายงาน '+thai(c.updated,'stamp')+'</p>'+mbInfo(c);
 if(['2','3','4','12','13'].includes(index)&&c.enabled)tools+=btn('scanInfo','อ่านข้อมูลเครื่องใหม่','refresh','wide');
 scannerScreen(title,'<div class="buttons">'+mbBack()+'</div><p>'+e(sn)+' · คู่มือ MB10-VL หน้า '+page+'</p>'+tools+
 rows.map(([en,th,desc,keys])=>'<section class="scanner"><h3>'+e(th)+'</h3>'+(keys?'':'<small>ยังไม่มีคำสั่งระยะไกลที่ยืนยันได้</small><br>')+'<small>ที่เครื่อง · M/OK › '+e(path)+' › '+e(en)+'</small><p>'+e(desc)+'</p>'+(keys||[]).map(key=>mbOption(c,key)).join('')+'</section>').join(''),{page:'section',sn,index});
}
async function mbEdit({key}){
 const sn=selectedSN,c=await scanner('read',{serial:sn});
 if(!c.enabled||!c.online||sn!==selectedSN)throw Error('ต้องเปิดรับเวลาและเชื่อมต่อเครื่องก่อน');
 const restart=key===undefined;
 const [name,min,max]=restart?['รีสตาร์ตเครื่อง']:deviceOptions[key];
 const before=c.info?.[key];
 if(!restart&&(before==null||!(Date.now()-Date.parse(c.info.optionsAt)<600000)))throw Error('โปรดอ่านข้อมูลเครื่องใหม่');
 hubRevision=c.revision;
 scannerScreen(name,form(restart?'mb-restart':'mb-write','<p>เครื่อง '+e(c.label)+' · '+e(sn)+'</p>'+
 (restart?'<p>เครื่องจะหยุดรับสแกนชั่วคราว โปรดตรวจว่าไม่มีผู้ใช้งาน</p>':'<p>ค่าเดิม '+e(before)+' · เครื่องอาจไม่รองรับการเขียนค่านี้ ระบบจะขออ่านซ้ำหลังเครื่องตอบรับ</p><input type="hidden" name="key" value="'+e(key)+'"><input type="hidden" name="before" value="'+e(before)+'">'+field(name+' ('+min+'–'+max+')','value',before,'number','min="'+min+'" max="'+max+'" required'))+
 field('พิมพ์ SN เพื่อยืนยัน','confirm','','text','required autocomplete="off"'),'ยืนยันส่งคำสั่ง'),{page:'edit',sn,key});
}
function mbRecords(){
 scannerScreen('ค้นหารายการที่รับแล้ว',mbBack()+form('mb-records',field('วันที่','day',today(),'date','required')+field('PIN หรือรหัสบุคลากร (เว้นว่างเพื่อดูทั้งหมด)','pin','','text','inputmode="numeric" maxlength="20"'),'ค้นหา')+'<div id="mb-list" aria-live="polite"></div>',{page:'records',sn:selectedSN});
}
async function mbFind(p){
 const {rows}=await scanner('records',{...p,serial:selectedSN});
 const target=$('#mb-list');
 if(target)target.innerHTML=(rows.length?btn('downloadScanRows','ดาวน์โหลด CSV','file','quiet'):'')+'<p>'+ (rows.length>2000?'แสดง 2,000 รายการแรก กรุณากรองด้วย PIN':rows.length+' รายการ')+'</p>'+rows.slice(0,2000).map(x=>'<div class="mb-row">'+e(x.name||x.person)+' · PIN '+e(x.pin)+'<br>'+thai(x.scanned,'stamp')+' · '+(x.result==='ok'?'รับแล้ว':'ตรวจสอบ')+'</div>').join('');
 const exportButton=target?.querySelector('[data-act="downloadScanRows"]');
 if(exportButton)exportButton.onclick=()=>scannerCSV([['เวลา','PIN','รหัสบุคลากร','ชื่อ','ผล'],...rows.slice(0,2000).map(x=>[x.scanned,x.pin,x.person,x.name,x.result])],p.day);
}

let selectedSN;
async function scanner(action,p={}){
  if(!data||!admin(data))throw new Error('เฉพาะผู้ดูแลระดับ 1');
  const session=token,epoch=scannerEpoch;
  const result=await rpc('scanner',{action,...p},session);
  if(epoch!==scannerEpoch)throw Object.assign(new Error(),{code:'navigated'});
  if(!data||!admin(data)||session!==token)throw new Error('กรุณาเข้าสู่ระบบใหม่');
  return result;
}
const scanBtn=(act,label,serial)=>btn(act,label,'device','quiet','data-sn="'+e(serial)+'"');
async function hubLogin(){
 const {devices}=await scanner('list');
 scannerScreen('จัดการเครื่องสแกน',devices.map(x=>'<section class="scanner"><h3>'+e(x.label)+(x.primary?' · เครื่องหลัก':'')+'</h3><p>SN '+e(x.serial)+' · '+(x.online?'ออนไลน์':x.seen?'ออฟไลน์':'รอสัญญาณ')+' · '+(x.enabled?'เปิดรับเวลา':'หยุดรับเวลา')+'</p><p>ติดต่อล่าสุด '+thai(x.seen,'stamp')+'<br>สแกนล่าสุด '+thai(x.latest,'stamp')+'</p><div class="buttons">'+scanBtn('mbHome','เมนูเครื่อง MB10-VL',x.serial)+scanBtn('inspect','ข้อมูลและคำสั่ง',x.serial)+scanBtn('configure','ตั้งค่าและจับคู่ PIN',x.serial)+'</div></section>').join('')+
 '<p>สถานะหน้าแรกอ้างอิงเครื่องหลัก เครื่องเพิ่มเติมต้องใช้เซิร์ฟเวอร์ HTTPS และเครือข่ายต้นทางที่อนุญาต</p>'+btn('registerScanner','ลงทะเบียนเครื่องเพิ่ม','device','wide')+btn('hub','รีเฟรช','','wide quiet'),{page:'list'});
}
function registerScanner(){
 scannerScreen('ลงทะเบียนเครื่อง',form('scanner-add',field('ชื่อเครื่อง','label','','text','required maxlength="60"')+field('หมายเลขเครื่อง (SN)','serial','','text','required maxlength="48"')+'<p>เริ่มต้นโดยปิดรับเวลา ตรวจสอบ SN และจับคู่ PIN ก่อนเปิดใช้งาน</p>','ลงทะเบียน'),{page:'register'});
}
async function inspect({sn}){
 const c=await scanner('read',{serial:sn});
 selectedSN=sn;hubRevision=c.revision;
 const names={...toolLabels,roster:'อ่านรายชื่อ',adduser:'เพิ่มผู้ใช้',rename:'แก้ชื่อ',checkuser:'อ่านชื่อกลับ',option:'ตั้งค่าเครื่อง',verify:'ตรวจค่าหลังบันทึก',reboot:'รีสตาร์ต',save:'แก้การตั้งค่า',register:'ลงทะเบียน',cancel:'ยกเลิก',logs:'ขอเวลาย้อนหลัง',recover:'ทบทวนหลังขาดการติดต่อ',info:'ขอข้อมูลเครื่อง'};
 const jobs=c.jobs.map(j=>{
 const task=Object.hasOwn(toolLabels,j.kind)||['logs','recover','info','option','verify','reboot','roster','adduser','rename','checkuser'].includes(j.kind);
 const wait=task&&!j.cancelled&&!j.sent&&!j.expired;
 const status=j.kind==='auditday'&&j.details?.device!=null?'เครื่อง '+j.details.device+' · Cloud '+j.details.cloud+' · '+(j.details.device===j.details.cloud?'จำนวนเท่ากัน':'จำนวนต่างกัน ควรดึงย้อนหลัง'):['adduser','rename'].includes(j.kind)&&j.details?.checked?(j.details.name===j.details.actual?'ตรวจชื่อกลับตรงกัน':'ชื่ออ่านกลับไม่ตรง'):j.kind==='option'&&j.details?.checked?(j.details.actual===j.details.value?'ตรวจสอบค่าใหม่แล้ว':j.details.actual==null?'ยังยืนยันค่าไม่ได้':'ค่าอ่านกลับไม่ตรง') : !task?'บันทึกแล้ว':j.cancelled?'ยกเลิกแล้ว':j.ack!=null?j.ack==='0'?'เครื่องตอบรับ (0)':'เครื่องตอบกลับ '+j.ack:j.expired?'หมดเวลา':j.sent?'รอผลตอบกลับ':'รอส่ง';
 return '<section class="scanner"><strong>#'+j.id+' '+e(names[j.kind])+(j.details?.pin?' · PIN '+e(j.details.pin):'')+(j.kind==='option'?' · '+e(deviceOptions[j.details.key]?.[0]||j.details.key)+' '+e(j.details.before)+' → '+e(j.details.value):'')+'</strong><p>'+e(status)+' · '+thai(j.created,'stamp')+'<br>ผู้ดำเนินการ '+e(j.actor)+(j.first_day?'<br>'+thai(j.first_day)+' – '+thai(j.last_day):'')+'</p>'+(wait?btn('cancelScan','ยกเลิกคำสั่ง','','quiet','data-id="'+j.id+'"'):'')+'</section>';
 }).join('');
 scannerScreen(c.label,'<div class="buttons">'+btn('hub','ทุกเครื่อง')+mbBack()+scanBtn('inspect','รีเฟรช',sn)+'</div><p>SN '+e(sn)+' · วันนี้รับแล้ว '+c.recent+' รายการ</p>'+
 (c.updated?'<p>เครื่องรายงานเมื่อ '+thai(c.updated,'stamp')+'</p><dl>'+Object.entries(c.info).filter(([k])=>k!=='optionsAt').map(([k,v])=>'<dt>'+e(k)+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>':'<p>ยังไม่มีข้อมูลรุ่นหรือความจุที่เครื่องรายงาน</p>')+
 (c.enabled?btn('scanInfo','ขอข้อมูลเครื่อง','device','wide')+
 '<div class="buttons">'+toolButton('sendnew')+toolButton('auditday')+'</div><h3>ดึงรายการลงเวลาย้อนหลัง</h3><p>เลือกได้ครั้งละ 30 วัน ตั้งแต่ '+thai(c.since)+' ถึงวันนี้ คำสั่งรอส่งได้ 24 ชั่วโมง</p>'+
 form('scan-logs',field('เริ่มวันที่','from',today(),'date','required min="'+c.since+'" max="'+today()+'"')+field('ถึงวันที่','to',today(),'date','required min="'+c.since+'" max="'+today()+'"'),'ขอข้อมูลย้อนหลัง'):'<p>เปิดรับเวลาในการตั้งค่าเพื่อส่งคำสั่ง</p>')+
 '<h3>ประวัติล่าสุด</h3><p>เครื่องตอบรับเพียงยืนยันผลคำสั่ง กรุณาตรวจจำนวนสแกนในรายงานรายวัน</p>'+(jobs||'<p>ยังไม่มีคำสั่ง</p>')+
 '<p>เปิดเมนูเครื่องเพื่อดูตัวเลือกที่รองรับ หากคำสั่งหมดเวลา ตรวจสอบที่ตัวเครื่องก่อนสั่งซ้ำ</p>',{page:'commands',sn});
}
async function queueScan(action,p={}){
 const serial=selectedSN;
 const result=await scanner(action,{serial,revision:hubRevision,...p});
 try{await inspect({sn:serial});}catch{close();toast('บันทึกแล้ว โปรดเปิดประวัติใหม่');return;}
 toast(result.id?'เข้าคิว #'+result.id:'ยกเลิกแล้ว');
}
async function configure({sn}){
 const c=await scanner('read',{serial:sn});
 selectedSN=sn;
 hubRevision=c.revision;
 scannerScreen('ตั้งค่า Cloud ADMS',form('hub-save',
    '<p>SN '+e(c.serial)+' · บันทึกได้แม้เครื่องออฟไลน์</p>'+
    field('ชื่อเครื่อง','label',c.label,'text','required maxlength="60"')+
    '<label class="option"><input type="checkbox" name="recover" '+(c.recover?'checked':'')+'>ขอเวลาอัตโนมัติเมื่อกลับมาออนไลน์หลังขาดการติดต่อเกิน 5 นาที (ย้อนหลังสูงสุด 30 วัน)</label>'+
    '<p class="note">ใช้เวลาแรกและเวลาสุดท้ายของวันตามเวลาประเทศไทย สแกนครั้งเดียวจะบันทึกเฉพาะเวลาเข้า</p>'+
    '<label class="option"><input type="checkbox" name="enabled" '+(c.enabled?'checked':'')+'>เปิดรับรายการลงเวลา</label>'+
    '<label for="mapping">จับคู่ PIN กับรหัสบุคลากร</label><textarea id="mapping" name="mapping" rows="5" placeholder="1=10001">'+
    e(Object.entries(c.mapping).map(x=>x.join('=')).join('\n'))+
    '</textarea><p>หนึ่งคู่ต่อบรรทัด หาก PIN ตรงกับรหัสบุคลากรอยู่แล้วให้เว้นว่าง เกณฑ์นี้มีผลกับรายการที่รับใหม่เท่านั้น</p>'+
    '<label class="option"><input type="checkbox" required>ตรวจสอบหมายเลขเครื่องและการจับคู่แล้ว</label>','บันทึกการตั้งค่า'),{page:'config',sn});
}
async function submit(id,p){
  switch(id){
    case 'login':return login(p);
    case 'activate':
      if(p.password!==p.confirm)throw new Error('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
      delete p.confirm;return login(p);
    case 'reportForm':
      return load({range:period(p),report:p,ready:true,q:'',filter:''});
    case 'role':case 'role-access':
      const person=data.people.find(x=>x.pid===(id==='role-access'?p.pid:modal.dataset.pid));
      if(!person)throw new Error('ไม่พบรายชื่อบุคลากร กรุณาโหลดข้อมูลใหม่');
      await rpc('role',{pid:person.pid,before:person.level,level:p.level},token);
      break;
    case 'grant':case 'revoke':
      await rpc('permission',{pid:id==='grant'?p.pid:modal.dataset.pid,allow:id==='grant'},token);
      break;
    case 'config':
      await rpc('settings',configInput(data,modal.dataset.section,p),token);
      break;
    case 'device-tool':{
      const kind=scannerRoute?.kind;
      if(!Object.hasOwn(toolLabels,kind))return;
      if(!['auditday','sendnew'].includes(kind)){
        if(p.confirm!==selectedSN)throw Error('SN ไม่ตรงกับเครื่องที่เลือก');
        if(!reviewScanner('ยืนยัน'+toolLabels[kind]+(p.pin?' สำหรับ PIN '+p.pin:'')+' ที่ '+selectedSN))return;
      }
      return queueScan(kind,p);
    }
    case 'add-device-user':
    case 'rename-device-user':{
      if(p.confirm!==selectedSN)throw Error('SN ไม่ตรงกับเครื่องที่เลือก');
      if(!/^[a-zA-Z0-9ก-๙ ._-]{1,17}$/.test(p.name.trim())||p.name.trim()===p.before)throw Error('กรุณาตรวจชื่อใหม่');
      if(!reviewScanner('ยืนยันส่งชื่อ '+p.name.trim()+' ไปยัง PIN '+p.pin+' บนเครื่อง '+selectedSN))return;
      return queueScan(id==='add-device-user'?'adduser':'rename',p);
    }
    case 'mb-records':return mbFind(p);
    case 'mb-restart':
    case 'mb-write':{
      if(p.confirm!==selectedSN)throw Error('หมายเลข SN ไม่ตรงกับเครื่องที่เลือก');
      if(id==='mb-write'&&(!deviceOptions[p.key]||p.before===p.value))throw Error('เลือกค่าใหม่ที่ต่างจากเดิม');
      if(!reviewScanner(id==='mb-restart'?'ยืนยันรีสตาร์ต '+selectedSN+' ตอนนี้หรือไม่':'ส่งค่าใหม่ '+p.value+' ไปยัง '+selectedSN+' หรือไม่'))return;
      return queueScan(id==='mb-restart'?'reboot':'option',p);
    }
    case 'scanner-add':await scanner('register',{serial:p.serial.trim(),label:p.label});break;
    case 'scan-logs':return queueScan('logs',{from:p.from,to:p.to});
    case 'hub-save':
      if(!reviewScanner('ยืนยันบันทึกการตั้งค่า '+selectedSN+' และยกเลิกคำสั่งที่ยังไม่ส่ง'+(!p.enabled?' พร้อมปิดรับเวลา':'')+' หรือไม่'))return;
      await scanner('save',{revision:hubRevision,serial:selectedSN,label:p.label,
        mapping:parseMapping(p.mapping),enabled:p.enabled==='on',recover:p.recover==='on'});
      break;
    case 'invite': {
      const result=await rpc('invite',{pid:modal.dataset.pid},token);
      open('รหัสเปิดใช้งาน','<p>สำหรับรหัสบุคลากร '+e(modal.dataset.pid)+' · ใช้ได้ครั้งเดียวภายใน 15 นาที</p>'+
        field('รหัสใช้ครั้งเดียว','invite',result.invite,'text','readonly')+
        btn('copy','คัดลอกรหัส','copy','wide quiet')+'<p class="note">หลังปิดหน้าต่างจะไม่สามารถดูรหัสนี้ได้อีก</p>');
      return;
    }
    case 'pick-day':{
      if(!manager(data)||s.page!=='history'||!p.date)return;
      const month=p.date.slice(0,7);
      if(month!==s.month&&!await load({month}))return;
      return manageDay(data.me.pid,p.date);
    }
    case 'time':case 'annotation':{
      if(!managed||modal.dataset.view!=='manage')return;
      const row=managed;
      const payload=dayCommand(data,row,id,p);
      await rpc(id,payload,token);
      if(row!==managed)return;
      break;
    }
    case 'leave':
      if(!manager(data))throw new Error('ไม่มีสิทธิ์จัดการการลา');
      await rpc('leave',{...p,pid:modal.dataset.pid||p.pid,id:modal.dataset.leave||null,version:modal.dataset.version||null},token);
      break;
    case 'person':
      await rpc('person',{...p,create:!modal.dataset.pid,before:data.people.find(x=>x.pid===modal.dataset.pid)},token);
      break;
    default:return;
  }
  if(id==='hub-save'||id==='scanner-add'){
    resetScanner();history.replaceState(null,'',location.href);
  }
  close();toast('บันทึกแล้ว');
  await load(id==='leave'?{day:p.date,month:p.date.slice(0,7),filter:'',q:''}:{});
}
window.addEventListener('beforeunload',ev=>{
  if(!saving)return;
  ev.preventDefault();ev.returnValue='';
});
document.addEventListener('submit',async ev=>{
  ev.preventDefault();
  const f=ev.target;
  const button=f.querySelector('button[type="submit"],button:not([type])');
  if(!button||button.disabled)return;
  message('#scanner-error','');
  button.disabled=true;
  const old=button.innerHTML;
  button.textContent='กำลังดำเนินการ…';
  message(modal.open?'#modal-error':data?'#warning':'#login-error','');
  saving=true;
  try{await submit(f.id,Object.fromEntries(new FormData(f)));}
  catch(error){fail(error);}
  finally{saving=false;button.innerHTML=old;button.disabled=false;}
});
function updateResults(){
  const template=document.createElement('template');
  template.innerHTML=content(data,s);
  const results=template.content.querySelector('.results');
  if(results&&$('.results'))$('.results').replaceChildren(...results.childNodes);
}
document.addEventListener('input',ev=>{
  if(ev.target.id==='search'){s.q=ev.target.value;updateResults();}
});
document.addEventListener('change',async ev=>{
  const el=ev.target;
  const report=el.closest?.('#reportForm');
  if(report&&s.page==='report'){
    // An in-flight preview must never re-enable print for an obsolete selection.
    if(busy){requestId++;busy=false;$('#private-actions [data-act="refresh"]').classList.remove('spinning');}
    s={...s,report:Object.fromEntries(new FormData(report)),ready:false,q:'',filter:''};
    message('#warning','');
    render();
    document.getElementById(el.dataset.calendar?el.id+'-picker':el.id)?.focus({preventScroll:true});
    return;
  }
  if(el.id==='ack'){s.ack=el.checked;updateResults();return;}
  if(el.id==='day'&&el.value)await load({day:el.value});
  if(el.id==='month'&&/^\d{4}-\d\d$/.test(el.value))await load({month:el.value});
  if(el.id==='filter'){s.filter=el.value;render();}
  if(el.id==='pushDetail'&&data)return setDetail(el);
  if(el.id==='scanPush'&&data)return scanPush(el);
  if(el.id==='notify'&&data){
    const key='notify.'+data.me.pid;
    try{
      if(el.checked&&await Notification.requestPermission()!=='granted'){
        el.checked=false;message('#modal-error','ยังไม่ได้รับอนุญาตให้แจ้งบนอุปกรณ์ คุณยังอ่านการแจ้งเตือนในแอปได้');
      }
      pref(key,el.checked?'1':null);
    }catch{el.checked=false;message('#modal-error','อุปกรณ์นี้ใช้การแจ้งเตือนภายในแอปได้');}
  }
});
const actions={
  scannerBack,
  firstSkip:()=>{if(data){pref('pushChoice.'+data.me.pid,'off');close();}},
  firstEnable:async()=>{
    const el=$('#scanPush'),skip=$('#firstSkip');
    if(!data||!el?.pushConfig||el.disabled)return;
    skip.disabled=true;
    await scanPush(el);
    if(!el.isConnected)return;
    if(el.checked&&data&&pref('pushOwner')===data.me.pid){close();toast('เปิดแจ้งเตือนการลงเวลาแล้ว');return;}
    skip.disabled=false;
    if(Notification.permission!=='denied'){$('#confirmPush').hidden=false;el.checked=true;}
  },
  confirmPush:()=>scanPush($('#scanPush')),
  help:()=>open('วิธีใช้งาน TimeFlow','<ol><li>เข้าสู่ระบบด้วยรหัสบุคลากร 5 หลักและรหัสผ่านเดิม หรือขอรหัสเปิดใช้งานจากผู้ดูแล</li><li>สแกนที่เครื่องของโรงเรียน แล้วตรวจเวลาเข้าออกในเมนู “ของฉัน”</li><li>แตะรูปกระดิ่งเพื่อดูรายการใหม่และทำเครื่องหมายว่าอ่านแล้ว</li><li>หากเวลาคลาดเคลื่อน แจ้งผู้ดูแลพร้อมวันที่และเวลาที่สแกน</li></ol>'),
  forgot:()=>open('ลืมรหัสผ่าน','<p>ติดต่อผู้ดูแลระบบของโรงเรียนเพื่อยืนยันตัวตนและขอรหัสเปิดใช้งานใหม่สำหรับบัญชีบุคลากร จากนั้นตั้งรหัสผ่าน TimeFlow ใหม่ได้ที่นี่</p>'+btn('activate','เปิดใช้งานบัญชี','lock','primary wide')),
  activate,install,close,profile,bell,person:x=>editPerson(x.pid),'edit-leave':x=>editLeave(x.id),
  'recent-scans':()=>open('ประวัติสแกนล่าสุด','<div id="scan-history">'+scanHistory(data,s)+'</div>','scans'),
  'manage-day':x=>manageDay(x.pid,x.date),'pick-day':pickDay,'edit-time':()=>dayMode(true),'edit-note':()=>dayMode(false),
  invite:x=>invite(x.pid),hub:hubLogin,remoteTool,requestRoster,reloadRoster:()=>remotePeople({index:scannerRoute.index}),newScannerUser:()=>personOnScanner(),renameScannerUser:personOnScanner,mbHome,mbPage,mbRecords,mbEdit:x=>{if(Object.hasOwn(deviceOptions,x.key))return mbEdit(x);},mbRestart:()=>mbEdit({}),configure,inspect,registerScanner,scanInfo:()=>queueScan("info"),cancelScan:x=>queueScan("cancel",{id:x.id}),role:x=>editRole(x.pid),revoke:x=>revoke(x.pid),config:x=>editConfig(x.key),
  'day-detail':x=>go('home',{day:x.date,q:x.pid}),
  copy:async()=>{try{await navigator.clipboard.writeText($('#f-invite').value);$('#modal [data-act="copy"]').textContent='คัดลอกแล้ว';}
    catch{$('#f-invite').select();message('#modal-error','เลือกข้อความแล้ว กรุณาคัดลอกรหัส');}},
  reveal:()=>{
    const input=$('#password'),show=input.type==='password',button=$('[data-act="reveal"]');
    input.type=show?'text':'password';button.innerHTML=icon(show?'hidden':'eye');button.setAttribute('aria-label',show?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน');
  },
  logout:async()=>{const current=token;const pending=pref('pushOwner')?stopPush(current):Promise.resolve();off();try{await pending;}catch{message('#login-error','กรุณาปิดสิทธิ์แจ้งเตือนในเครื่อง เพราะยกเลิกการรับแจ้งเตือนไม่สำเร็จ');}try{await rpc('logout',{},current);}catch{message('#login-error','ออกจากเครื่องนี้แล้ว แต่เซิร์ฟเวอร์ยังไม่ยืนยันการปิดเซสชัน');}},
  refresh:async()=>{if(await load())toast('อัปเดตข้อมูลแล้ว');},
  go:x=>go(x.page),next:()=>load({day:shift(s.day,1)}),prev:()=>load({day:shift(s.day,-1)}),today:()=>load({day:today()}),
  filter:x=>{s.filter=s.filter===x.filter?'':x.filter;s.q='';render();},
  read:()=>mark(unread(data).map(x=>x.id)),notice:x=>notice(x.id),
  csv:exportCSV,print:printReport,zoom:(_,button)=>toggleScale(button),
  'daily-print':()=>go('report',{report:defaults(s.day),range:[s.day,s.day],ready:true,q:s.q,filter:s.filter})
};
document.addEventListener('click',async ev=>{
  const button=ev.target.closest('[data-act]');
  if(!button||button.disabled)return;
  if(button.closest('#scanner-page')){
    if(saving)return;
    if((['section','directory'].includes(scannerRoute?.page)&&button.dataset.act==='mbHome')||
       (scannerRoute?.page==='menu'&&button.dataset.act==='hub'&&history.state?.from==='list')){
      scannerBack();return;
    }
    scannerEpoch++;
  }
  try{await actions[button.dataset.act]?.(button.dataset,button);}catch(error){fail(error);}
});
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
  navigator.serviceWorker.addEventListener('message',event=>{if(event.data==='open-inbox'&&data)bell();});
}
if(token){
  $('#login-button').disabled=true;
  load().finally(()=>$('#login-button').disabled=false);
}

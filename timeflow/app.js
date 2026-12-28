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
function resetTimes(){return resetRecords(false);}
function resetLeaves(){return resetRecords(true);}
function resetNotes(){return resetRecords(false,true);}
function resetRecords(leave,notes=false){
 const op=notes?'reset_notes':leave?'reset_leaves':'reset_times',label=notes?'หมายเหตุรายวัน':leave?'รายการลา':'รายการลงเวลา';
 if(!data||!admin(data))return;
 const session=token;
 open('รีเซ็ต'+label,'<div class="stack"><p>ลบเฉพาะ'+label+'ในฐานข้อมูลที่ใช้ร่วมกัน ทุกแอปที่ใช้ตารางนี้จะเห็นผลทันที</p>'+
  (notes?'<small>ลบเฉพาะข้อความที่บันทึกในช่องหมายเหตุ คงเวลาเข้าออก การลา ภารกิจ และรายการยกเว้นไว้ สำเนา JSON มีข้อความส่วนบุคคล โปรดเก็บในที่ปลอดภัย</small>':leave?'<small>ใช้วันที่ลา ไม่กระทบเวลาเข้าออก หมายเหตุ หรือทะเบียนบุคลากร สำเนา JSON ไม่รวมเหตุผลการลาและผู้อนุมัติ</small>':'<small>คงข้อมูลบุคลากร การลา บัญชี และประวัติสแกนต้นทาง การดึงย้อนหลังอาจทำให้รายการกลับมาได้</small>')+
  '<div id="reset-dates">'+(leave?'<label for="leave-category">ประเภทที่ต้องการลบ</label><select id="leave-category"><option value="leave">เฉพาะประเภทที่ขึ้นต้นด้วย “ลา”</option><option value="normal">การลาและภารกิจ (ไม่รวมยกเว้น)</option><option value="all">ทุกประเภท รวมรายการยกเว้น</option></select>':'')+field('ตั้งแต่วันที่','reset-from',data.today,'date','required')+field('ถึงวันที่','reset-to',data.today,'date','required')+'</div>'+
  '<button type="button" class="button quiet" id="reset-preview">ตรวจสอบก่อนลบ</button>'+
  '<div role="status" id="reset-info"></div><div id="reset-review" class="stack"></div>'+
  btn('database','กลับไปจัดการฐานข้อมูล','back','quiet')+'</div>',notes?'resetNotes':leave?'resetLeaves':'resetTimes');
 const from=$('#f-reset-from'),to=$('#f-reset-to'),review=$('#reset-review'),info=$('#reset-info'),check=$('#reset-preview');
 const category=$('#leave-category');
 if(leave)category.onchange=clearReview;
 let seq=0;
 function clearReview(){
  seq++;review.replaceChildren();info.textContent='';check.disabled=false;message('#modal-error','');
 }
 from.onchange=to.onchange=clearReview;
 check.onclick=async()=>{
  clearReview();
  const id=seq,active=()=>seq===id&&modal.open&&from.isConnected&&session===token&&data&&admin(data);
  const range={from:from.value,to:to.value};
  if(leave)range.category=category.value;
  if((!range.from||!range.to||range.from>range.to)){info.textContent='กรุณาตรวจช่วงวันที่';return;}
  check.disabled=true;info.textContent='กำลังตรวจนับ…';
  try{
   const x=await rpc(op,{...range,mode:'preview'},session);
   if(!active())return;
   info.textContent=x.count?thai(x.first,'full')+' – '+thai(x.last,'full')+' · '+x.count.toLocaleString('th-TH')+' รายการ':'ไม่พบ'+label;
   if(leave&&x.count)info.textContent+=' · '+Object.entries(x.types).map(([type,n])=>type+' '+n).join(' · ');
   if(!x.count)return;
   review.innerHTML='<p>ช่วงที่เลือก '+thai(range.from,'full')+' – '+thai(range.to,'full')+'</p><button type="button" class="button quiet" id="reset-copy">ดาวน์โหลดสำเนาก่อนลบ (JSON)</button>'+
    '<label for="reset-code">ลบแล้วกู้คืนจากแอปไม่ได้ พิมพ์ “ลบ '+x.count+'” เพื่อยืนยัน</label>'+
    '<input id="reset-code" autocomplete="off"><button type="button" id="reset-send" class="button danger" disabled>ลบ'+label+'</button>';
   const code=$('#reset-code'),send=$('#reset-send'),copy=$('#reset-copy');
   code.oninput=()=>{send.disabled=code.value.trim()!=='ลบ '+x.count;};
   copy.onclick=async()=>{
    copy.disabled=true;
    try{
     const backup=await rpc(op,{...range,mode:'copy',version:x.version},session);
     if(active())saveFile((notes?'TimeFlow-notes-':leave?'TimeFlow-leaves-':'TimeFlow-times-')+x.first+'_'+x.last+'.json','application/json',JSON.stringify(backup));
    }catch(err){if(active())fail(err);}
    finally{copy.disabled=false;}
   };
   send.onclick=async()=>{
    if(!active()||send.disabled||code.value.trim()!=='ลบ '+x.count)return;
    const confirmation=code.value.trim();
    if(from.value!==range.from||to.value!==range.to||(leave&&category.value!==range.category)){clearReview();return;}
    review.replaceChildren();check.disabled=true;$('#reset-dates').hidden=true;
    info.textContent='กำลังลบรายการที่ยืนยัน…';
    try{
     const result=await rpc(op,{...range,mode:'delete',version:x.version,confirmation},session);
     if(active())info.textContent='ลบ'+label+'แล้ว '+result.deleted+' รายการ';
    }catch(err){if(active()){info.textContent='ยังยืนยันผลไม่ได้ กรุณาตรวจนับอีกครั้ง';fail(err);}}
    finally{if(active()){check.disabled=false;$('#reset-dates').hidden=false;}}
   };
  }catch(err){if(active()){info.textContent='ตรวจสอบไม่สำเร็จ';fail(err);}}
  finally{if(active())check.disabled=false;}
 };
}
function database(){
 if(!data||!admin(data))return;
 const session=token;
 open('จัดการฐานข้อมูล','<div class="stack"><div id="db-totals"></div>'+
  '<label for="db-month">เดือนที่ต้องการตรวจสอบ</label><input type="month" required id="db-month" value="'+data.today.slice(0,7)+'">'+
  '<div id="db-result" role="status"></div><div class="buttons"><button type="button" class="button quiet" id="db-refresh">'+icon('refresh')+' ตรวจอีกครั้ง</button>'+
  '<button type="button" class="button primary" id="db-export" disabled>ส่งออก JSON</button></div>'+
  '<small class="muted">ไฟล์มีทะเบียนบุคลากรทั้งหมด เวลาเข้าออกและรายการลาเฉพาะเดือนที่เลือก ไม่รวมหมายเหตุรายวัน รหัสผ่าน เหตุผลการลา หรือข้อมูลชีวมิติ โปรดเก็บไฟล์ในที่ปลอดภัย</small>'+
  '<div role="status" id="db-status"></div>'+btn('resetTimes','รีเซ็ตรายการลงเวลา','','danger')+'<strong>การลา / ลงหมายเหตุ</strong><small>หมายเหตุรายวันทั้งหมด <span id="notes-total">…</span> รายการ</small>'+btn('resetLeaves','รีเซ็ตรายการลา','','danger')+btn('resetNotes','รีเซ็ตหมายเหตุรายวัน','','danger')+'</div>','database');
 const month=$('#db-month'),result=$('#db-result'),totals=$('#db-totals'),status=$('#db-status'),save=$('#db-export');
 let sequence=0;
 async function run(download=false){
  const key=month.value,id=++sequence;
  const active=()=>modal.open&&month.isConnected&&session===token&&data&&admin(data)&&id===sequence&&key===month.value;
  if(!active())return;
  save.disabled=true;
  status.textContent=download?'กำลังเตรียมไฟล์…':'';
  if(!download){totals.textContent='';result.textContent='กำลังตรวจสอบข้อมูล…';}
  try{
   const x=await rpc('database_month',{month:key,mode:download?'export':'check'},session);
   if(!active())return;
   if(download){
    if(x.month!==key||x.format!=='TimeFlow-month-v1')throw Error('ตรวจสอบไฟล์ไม่ได้');
    saveFile('TimeFlow-'+key+'.json','application/json',JSON.stringify(x,null,2));
    status.textContent='เตรียมไฟล์แล้ว · บุคลากร '+x.people.length+' คน · ลงเวลา '+x.times.length+' รายการ · ลา '+x.leaves.length+' รายการ';
    return;
   }
   $('#notes-total').textContent=x.totalNotes??'—';
   totals.innerHTML='<strong>ข้อมูลทั้งหมดในระบบ</strong><div class="db-counts">'+
    [['บุคลากร',x.people],['ลงเวลา',x.totalTimes],['การลา',x.totalLeaves]].map(([label,n])=>'<div><strong>'+Number(n).toLocaleString('th-TH')+'</strong>'+label+'</div>').join('')+'</div>';
   result.innerHTML='<strong>'+thai(key+'-01','month')+'</strong><p>ลงเวลา '+x.times+' รายการ · ลา '+x.leaves+' รายการ · หมายเหตุ '+(x.notes??'—')+' รายการ</p>'+
    (x.issues.length?'<details><summary>ควรตรวจสอบ '+x.issues.length+' จุด</summary><small>วันนี้อาจยังไม่ถึงเวลาเลิกงาน ระบบจะไม่แก้ไขข้อมูลเอง</small><div class="db-list"></div><button type="button" class="button quiet" id="db-csv">ส่งออกรายการตรวจสอบ CSV</button></details>':'<p>ไม่พบเวลาไม่ครบ เวลาออกก่อนเข้า การลงเวลาซ้ำ หรือรหัสที่ไม่มีในทะเบียน</p>');
   if(x.issues.length){
    const list=$('#db-result .db-list');
    let offset=0;
    function more(){
     list.querySelector('button')?.remove();
     for(const i of x.issues.slice(offset,offset+15)){
      const row=document.createElement('p');
      row.textContent=thai(i.d)+' · รหัส '+(i.pid||'—')+' · '+i.reason;
      list.append(row);
     }
     offset+=15;
     if(offset<x.issues.length){
      const b=document.createElement('button');b.type='button';b.className='button quiet';b.textContent='แสดงเพิ่ม';b.onclick=more;list.append(b);
     }
    }
    more();
    $('#db-csv').onclick=()=>{if(session===token&&data&&admin(data))saveFile('TimeFlow-check-'+key+'.csv','text/csv;charset=utf-8',csv([['วันที่','รหัสบุคลากร','ข้อสังเกต'],...x.issues.map(i=>[i.d,i.pid,i.reason])]));};
   }
   save.disabled=false;
  }catch(err){
   if(!active())return;
   if(err.code==='expired')return fail(err);
   (download?status:result).textContent=err.message;
  }finally{if(download&&active())save.disabled=false;}
 }
 month.onchange=()=>run();
 $('#db-refresh').onclick=()=>run();
 save.onclick=()=>run(true);
 return run();
}
function saveFile(name,type,body){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([body],{type}));
 link.download=name;
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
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
const deviceOptions={"WorkCode":["ถามรหัสงานเมื่อสแกน · 0 ปิด 1 เปิด",0,1],"VOLUME":["ระดับเสียง",0,100],"KeyPadBeep":["เสียงปุ่มกด",0,1],"IdleMinute":["พักหน้าจอ (นาที) · 0 ปิด",0,999],"AlarmReRec":["ช่วงป้องกันสแกนซ้ำ (นาที)",1,255],"AlarmAttLog":["เตือนเมื่อเหลือที่เก็บ (รายการ) · 0 ปิด",0,9999]};
const deviceMenus=[
 ['users','การจัดการผู้ใช้','User Mgt.',23,[
 ['New User','ผู้ใช้ใหม่','กำหนด ID ที่ไม่ซ้ำ ชื่อ แผนก สิทธิ์ และวิธียืนยันตัวตน ลงทะเบียนใบหน้าหรือนิ้วที่เครื่อง'],
 ['All Users','ผู้ใช้ทั้งหมด','ค้นหาด้วย ID หรือชื่อ เลือก Edit เพื่อแก้ข้อมูล หรือ Delete เฉพาะรายการที่ต้องการ ตรวจสอบ ID ก่อนลบ'],
 ['Display Style','การแสดงผล','เลือกรูปแบบที่ต้องการให้แสดงในรายการผู้ใช้']]],
 ['lock','การกำหนดสิทธิ์','User Role',29,[
 ['User Defined Role','กำหนดบทบาท','ลงทะเบียน Super Admin บนเครื่องก่อน เปิดบทบาท ตั้งชื่อ แล้วเลือกเมนูย่อยใน Define User Role'],
 ['User Mgt. › All Users › Edit','มอบสิทธิ์','เลือก User Role ในข้อมูลผู้ใช้ สิทธิ์นี้แยกจากระดับบัญชี TimeFlow']]],
 ['device','ตั้งค่าการสื่อสาร','COMM.',31,[
 ['Ethernet','เครือข่ายสาย LAN','ตรวจ IP, Subnet Mask, Gateway, DNS, DHCP และ TCP COMM. Port'],
 ['PC Connection','เชื่อมต่อคอมพิวเตอร์','ตรวจ Device ID และ Comm Key เก็บรหัสไว้ที่เครื่อง'],
 ['Wireless Network','Wi-Fi','เลือกเครือข่ายและตรวจสัญญาณ ตั้ง IP อัตโนมัติหรือกำหนดเอง'],
 ['Cloud Server Setting','Cloud ADMS','ตรวจชื่อโดเมน ที่อยู่ พอร์ต Proxy และ HTTPS การเปลี่ยนปลายทางอาจตัดการเชื่อมต่อกับ TimeFlow'],
 ['Network Diagnosis','ตรวจเครือข่าย','ตรวจการเชื่อมต่อจากเครื่อง แล้วเทียบเวลาติดต่อล่าสุดกับแอป']]],
 ['gear','ตั้งค่าระบบ','System',37,[
 ['Date Time','เวลาและวันที่','เทียบกับเวลาไทยด้านบน ตรวจรูปแบบวันที่และการแสดง 24 ชั่วโมง'],
 ['Attendance','รายละเอียดการบันทึก','ตั้งช่วงกันสแกนซ้ำ เตือนพื้นที่ใกล้เต็ม การลบแบบวนรอบ เวลาแสดงผลยืนยัน และช่วงเปรียบเทียบใบหน้า',['AlarmReRec','AlarmAttLog','WorkCode']],
 ['Face','รูปหน้า','ตรวจเกณฑ์ 1:1 และ 1:N การลงทะเบียน มุมหน้า คุณภาพภาพ ขนาดใบหน้า LED ความไว การตรวจจับใบหน้าจริง และ NIR'],
 ['Fingerprint','รายละเอียดลายนิ้วมือ','ตรวจเกณฑ์ 1:1 และ 1:N ความไวเซนเซอร์ จำนวนครั้งลองใหม่ และภาพลายนิ้วมือ'],
 ['Device Mode','ตั้งค่ารูปแบบเครื่อง','ตรวจรูปแบบการทำงานในเมนูนี้บนตัวเครื่องก่อนเปลี่ยน'],
 ['Security','ตั้งค่าความปลอดภัย','ตรวจการตั้งค่าบนตัวเครื่อง ไม่กรอกรหัสลับลงใน TimeFlow'],
 ['Reset','คืนค่าโรงงาน','สำรองข้อมูลและบันทึกการตั้งค่าเครือข่ายก่อนดำเนินการที่เครื่อง'],
 ['USB Upgrade','ปรับปรุงเฟิร์มแวร์','ใช้ไฟล์สำหรับรุ่นย่อยที่ผู้ผลิตรับรอง และตรวจเวอร์ชันก่อนอัปเกรด']]],
 ['bell','ตั้งค่าส่วนตัว','Personalize',43,[
 ['User Interface','หน้าจอและภาษา','เลือกภาพพื้นหลัง ภาษา เวลาปิดเมนู ภาพสไลด์ พักหน้าจอ และหน้าหลัก',['IdleMinute']],
 ['Voice','เสียง','ตรวจเสียงพูด เสียงกดปุ่ม และระดับเสียง',['VOLUME','KeyPadBeep']],
 ['Bell Schedules','เสียงกริ่ง','เพิ่มตาราง ระบุเวลา วันที่ทำซ้ำ เสียง และสถานะเปิดใช้งาน'],
 ['Punch State Options','สถานะการลงเวลา','เลือกโหมดปิด เลือกเอง อัตโนมัติ หรือใช้ร่วมกัน ตรวจเวลารอเลือกสถานะ'],
 ['Shortcut Key Mappings','ปุ่มลัด','เลือกปุ่ม กำหนดหน้าที่และเวลาสลับสถานะอัตโนมัติ']]],
 ['file','การจัดการข้อมูล','Data Mgt.',49,[['Delete Data','ลบข้อมูล','เลือกข้อมูลลงเวลาและช่วงวัน ข้อมูลทั้งหมด สิทธิ์ผู้ดูแล ภาพพื้นหลัง หรือภาพพักหน้าจอ สำรองและตรวจสอบข้อมูลก่อนลบทุกครั้ง']]],
 ['school','จัดการแผนก','Department',51,[['Add Department','เพิ่มแผนก','กำหนดชื่อและกะ เครื่องออกเลขแผนกอัตโนมัติ'],['All Departments','แก้ไขหรือลบ','ตรวจบุคลากรและตารางงานที่ผูกไว้ก่อนเปลี่ยนแผนก']]],
 ['calendar','ตั้งกะ','Shift Set',55,[['Attendance Rule','กฎการลงเวลา','กำหนดวิธีคำนวณสายและกลับก่อนเวลา รวมถึงประเภทตาราง'],['Shift Setting','กำหนดกะ','ระบุเวลาเริ่มและเลิกงานแต่ละช่วง'],['Schedule','จัดตาราง','จัดกะตามแผนกหรือบุคคล ตรวจวันเริ่มใช้ก่อนบันทึก']]],
 ['report','รายงาน','Report',63,[['Download Att. Report','รายงานลงเวลา','เสียบ USB และเลือกช่วงวันที่ต้องการ'],['Download Att. Setting Report','ส่งออกการตั้งค่า','เก็บไฟล์เดิมก่อนแก้กะหรือตารางงาน'],['Upload Att. Setting Report','นำเข้าการตั้งค่า','ตรวจรหัสและช่วงวันในไฟล์ก่อนนำเข้าด้วย USB'],['Setting','ตัวเลือกรายงาน','ตรวจการแยกหมายเลขเครื่องและรายงานบัตร']]],
 ['lock','ควบคุมการเข้า-ออก','Access Control',69,[['Access Control Options','ตัวเลือกประตู','ตรวจเวลาหน่วงกลอน ชนิดและเวลาหน่วงเซนเซอร์ เวลาหน่วงเตือน และเสียงเตือน เฉพาะเครื่องที่ติดตั้งอุปกรณ์']]],
 ['install','การจัดการ USB','USB Manager',71,[['Download','ดาวน์โหลด','เลือกข้อมูลลงเวลาหรือข้อมูลผู้ใช้ เก็บสื่อในที่ปลอดภัย'],['Upload','อัปโหลด','ตรวจไฟล์ภาพพักหน้าจอ ภาพพื้นหลัง หรือข้อมูลผู้ใช้ก่อนนำเข้า'],['Download Options','ตัวเลือกดาวน์โหลด','ตรวจการเข้ารหัสและปิดการลบข้อมูลหลังดาวน์โหลดหากต้องการเก็บข้อมูลเดิม']]],
 ['search','ค้นหาบันทึกตารางเวลา','Attendance Search',73,[['Attendance Record','ค้นหาที่เครื่อง','ระบุ User ID และช่วงวันที่ แล้วเทียบกับข้อมูลที่ TimeFlow รับไว้']]],
 ['eye','ทดสอบอัตโนมัติ','Auto Test',74,[['Test All','ทดสอบทั้งหมด','ทำตามคำแนะนำที่จอเครื่อง'],['Test LCD / Voice / Keyboard','จอ เสียง และปุ่ม','ตรวจสีจอ การเล่นเสียง และการตอบสนองของแต่ละปุ่ม'],['Test Fingerprint Sensor / Face / Clock RTC','เซนเซอร์ กล้อง และนาฬิกา','ตรวจภาพจากเซนเซอร์และกล้อง แล้วทดสอบนาฬิกา RTC']]],
 ['help','ข้อมูลระบบ','System Info',75,[['Device Capacity','ความจุ','ตรวจจำนวนผู้ใช้ ผู้ดูแล รหัสผ่าน ลายนิ้วมือ ใบหน้า และบันทึกลงเวลา'],['Device Info','รายละเอียดเครื่อง','ตรวจรุ่น SN, MAC, แพลตฟอร์ม และอัลกอริทึม'],['Firmware Info','เฟิร์มแวร์','ตรวจเวอร์ชันเฟิร์มแวร์และซอฟต์แวร์ของเครื่อง']]]
];
function machineGrid(){
 return '<div class="mb-grid">'+deviceMenus.map(([symbol,title],i)=>btn('mbPage',title,symbol,'mb-tile','data-index="'+i+'"')).join('')+'</div>';
}
const mbBack=()=>btn('mbHome','เมนูเครื่อง','back','quiet');
const mbInfo=c=>'<dl>'+Object.entries(c.info||{}).filter(([k])=>!['optionsAt','optionTimes'].includes(k)).map(([k,v])=>'<dt>'+e(deviceOptions[k]?.[0]||k)+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>';
function systemInfo(c,sn,admins){
 const i=c.info||{};
 const group=(title,rows)=>'<section class="scanner"><h3>'+title+'</h3><dl>'+rows.map(([k,v])=>'<dt>'+e(k)+'</dt><dd>'+e(v??'เครื่องไม่ได้รายงาน')+'</dd>').join('')+'</dl></section>';
 return group('จำนวนข้อมูลในเครื่อง',[['ผู้ใช้',i['ผู้ใช้']],['ผู้ดูแล',admins],['ลายนิ้วมือ',i['ลายนิ้วมือ']],['ใบหน้า',i['ใบหน้า']],['บันทึกลงเวลา',i['รายการลงเวลา']]])+
  group('ความจุ (ค่าและหน่วยตามที่เครื่องรายงาน)',[['ผู้ใช้',i['ความจุผู้ใช้']],['ลายนิ้วมือ',i['ความจุลายนิ้วมือ']],['ใบหน้า',i['ความจุใบหน้า']],['บันทึกลงเวลา',i['ความจุลงเวลา']]])+
  group('รายละเอียดเครื่อง',[['รุ่น',i['รุ่น']],['SN',sn],['IP ในเครือข่าย',i['IP']],['แพลตฟอร์ม',i['แพลตฟอร์ม']],['อัลกอริทึมลายนิ้วมือ',i['รุ่นอัลกอริทึมนิ้ว']],['อัลกอริทึมใบหน้า',i['รุ่นอัลกอริทึมใบหน้า']]])+
  group('เฟิร์มแวร์',[['เวอร์ชันเฟิร์มแวร์',i['เฟิร์มแวร์']],['เวอร์ชัน PUSH',i['PUSH']]]);
}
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
      audit:reconcile,recoverDate,userMenu,displayStyle,directory:remotePeople,devicePerson:personOnScanner,removePerson,remoteTool:remoteTool,edit:mbEdit,records:mbRecords,commands:inspect,config:configure};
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
 '<div class="buttons">'+toolButton('sendnew')+toolButton('auditday')+'</div>'+btn('reconcile','ตรวจผู้ที่ไม่มีรายการและดึงซ้ำ','search','wide')+machineGrid()+
 '<div class="buttons">'+scanBtn('inspect','คำสั่งและประวัติ',sn)+scanBtn('configure','ตั้งค่า TimeFlow',sn)+btn('mbRestart','รีสตาร์ต','refresh','quiet')+'</div>',{page:'menu',sn});
}
function mbOption(c,key){
 const [label,min,max]=deviceOptions[key],v=c.info?.[key];
 const observed=c.info?.optionTimes?.[key];
 const fresh=Date.now()-Date.parse(observed)<600000;
 const ready=c.enabled&&c.online&&fresh&&/^\d+$/.test(v)&&+v>=min&&+v<=max;
 return '<div class="mb-row"><strong>'+e(label)+'</strong><p>'+(v==null?'เครื่องยังไม่รายงานค่านี้':'ล่าสุด '+e(v)+' · '+(observed?thai(observed,'stamp'):'รออ่านค่าใหม่'))+'</p>'+
 (ready?btn('mbEdit','แก้ไข','edit','quiet','data-key="'+key+'"'):'<small>อ่านข้อมูลใหม่ก่อนแก้ไข หากยังไม่มีค่าให้ตั้งที่เครื่อง</small>')+'</div>';
}
const deviceRoles={0:'ผู้ใช้ธรรมดา',2:'ผู้ลงทะเบียน',6:'ผู้ดูแล',10:'สิทธิ์กำหนดเอง',14:'ผู้ดูแลสูงสุด'};
function scannerCSV(rows,file){
 if(!admin(data)||!rows.length)return;
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));
 link.download='TimeFlow-'+file+'.csv';link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function userMenu(){
 const sn=selectedSN;
 scannerScreen(deviceMenus[0][1],mbBack()+
 '<p id="directory-note" role="status" aria-live="polite">กำลังเชื่อมต่อเครื่องสแกน… กรุณารอสักครู่</p>'+
 '<div class="mb-user-menu stack">'+btn('newScannerUser','ผู้ใช้ใหม่','plus','wide','disabled')+
 btn('allDeviceUsers','ผู้ใช้ทั้งหมด','users','wide')+btn('displayStyle','การแสดงผล','eye','wide')+
 '</div><div class="buttons">'+btn('requestRoster','กำลังเชื่อมต่อ…','refresh','primary spinning','disabled')+
 scanBtn('inspect','ประวัติคำสั่ง',sn)+'</div>'+guideFor(0),{page:'userMenu',sn});
 return requestRoster();
}
function displayStyle(){
 const sn=selectedSN,compact=pref('rosterLayout.'+sn)==='compact';
 scannerScreen('การแสดงผล','<p>ใช้กับรายชื่อใน TimeFlow บนเบราว์เซอร์นี้เท่านั้น</p><div class="mb-user-menu stack">'+
 ['หลายบรรทัด','รวมบรรทัด'].map((name,i)=>'<label class="option"><input type="radio" name="roster-layout" value="'+(i?'compact':'multi')+'" '+(Boolean(i)===compact?'checked':'')+'>'+name+'</label>').join('')+
 '</div><p role="status" id="layout-status"></p>'+btn('allDeviceUsers','ผู้ใช้ทั้งหมด','users','primary'),{page:'displayStyle',sn});
 document.querySelectorAll('[name="roster-layout"]').forEach(x=>x.onchange=()=>{
  pref('rosterLayout.'+sn,x.value);
  $('#layout-status').textContent=pref('rosterLayout.'+sn)===x.value?'บันทึกแล้ว':'เบราว์เซอร์ไม่อนุญาตให้บันทึก';
 });
}
const editablePerson=x=>x?.role===0||(x?.role===14&&x.selfAdmin===true);
function personActions(x,writable){
 if(!/^\d{1,9}$/.test(x.pin))return '<p>เลขที่ผู้ใช้นี้อยู่นอกช่วงที่ส่งคำสั่งได้</p>';
 if(!editablePerson(x))return '<p>บัญชีสิทธิ์พิเศษนี้ดูได้อย่างเดียว ผู้ดูแลสูงสุดต้องเข้าสู่ระบบด้วยบัญชีระดับ 1 ที่มีรหัสตรงกับ PIN ของตนเอง</p>';
 const adminRow=x.role===14;
 const info=adminRow?'<p>บัญชีผู้ดูแลสูงสุดของคุณ · ป้องกันการลบและการเปลี่ยนสิทธิ์</p>':'';
 if(!writable)return info+'<p>โปรดอ่านรายชื่อใหม่เมื่อเครื่องออนไลน์</p>'+btn('requestRoster','อ่านรายชื่อจากเครื่อง','refresh','quiet');
 return info+'<div class="buttons">'+btn('renameScannerUser','แก้ไข','edit','quiet','data-pin="'+e(x.pin)+'"')+toolButton('enrollfp',x.pin)+toolButton('enrollface',x.pin)+(x.hascard===false?toolButton('enrollcard',x.pin):'')+(!adminRow&&/^[1-9]\d{0,8}$/.test(x.pin)?btn('removePerson','ลบ','user','quiet','data-pin="'+e(x.pin)+'"'):'')+'</div>';
}
async function remotePeople({index='0'}={}){
 const sn=selectedSN;
 const c=await scanner('read',{serial:sn});
 const roster=await scanner('users',{serial:sn});
 if(sn!==selectedSN)return;
 hubRevision=c.revision;
 const list=roster.users;
 const writable=roster.complete&&c.enabled&&c.online;
 const label=index==='1'?deviceMenus[1][1]:'ผู้ใช้ทั้งหมด';
 scannerScreen(label,mbBack()+guideFor(index)+'<div class="mb-id"><strong>'+e(c.label)+'</strong><p>อ่านได้ '+list.length+' จาก '+e(c.info?.['ผู้ใช้']??'—')+' คน · '+(roster.synced?thai(roster.synced,'stamp'):'ยังไม่ได้อ่านรายชื่อ')+'</p></div>'+
 '<div class="buttons">'+(c.enabled?btn('requestRoster','อ่านรายชื่อจากเครื่อง','refresh','primary'):'')+btn('reloadRoster','ดูผลล่าสุด','users')+scanBtn('inspect','ประวัติคำสั่ง',sn)+'</div>'+
 '<p id="directory-note" role="status">'+(writable?'อ่านรายชื่อครบแล้ว เลือกผู้ใช้เพื่อดูคำสั่งที่ใช้ได้':'เปิดรับเวลาและอ่านรายชื่อให้ครบก่อนเพิ่มหรือแก้ไข รอเครื่องตอบกลับแล้วกดดูผลล่าสุด')+'</p>'+
 (index==='1'?'<p>สิทธิ์บนเครื่องแยกจากบัญชี TimeFlow หน้านี้ตรวจสอบสิทธิ์ได้ แต่ไม่เปลี่ยนสิทธิ์ผู้ดูแลบนเครื่อง</p>':
 '<div class="buttons">'+(writable?btn('newScannerUser','ผู้ใช้ใหม่','plus','primary'):'')+scanBtn('configure','จับคู่ PIN',sn)+'</div>')+
 '<label for="directory-filter">ค้นหาชื่อ PIN หรือรหัสบุคลากร</label><input id="directory-filter" type="search" placeholder="ค้นหาในรายชื่อที่รับมา">'+
 '<div class="directory-tools"><label>เรียงรายชื่อในแอป<select id="directory-sort"><option value="pin">PIN</option><option value="name">ชื่อ</option><option value="role">สิทธิ์</option></select></label><label>แสดง<select id="directory-view"><option value="all">ทุกคน</option><option value="missing">ยังไม่จับคู่</option><option value="admin">สิทธิ์พิเศษ</option><option value="card">มีบัตร</option><option value="nocard">ไม่มีบัตร</option><option value="unknown">ไม่มีข้อมูลบัตร</option></select></label></div>'+
 '<button type="button" class="button quiet" id="dir-export">ส่งออกรายชื่อที่เลือก CSV</button><div id="directory-list"></div>',{page:'directory',sn,index});
 const sort=$('#directory-sort'),filter=$('#directory-filter'),view=$('#directory-view'),root=$('#directory-list');
 sort.value=pref('deviceOrder')||'pin';
 const draw=()=>{
  const term=filter.value.trim().toLowerCase();
  const rows=list.filter(x=>(view.value==='all'||(view.value==='missing'?!x.pid:view.value==='card'?x.hascard===true:view.value==='nocard'?x.hascard===false:view.value==='unknown'?x.hascard==null:x.role>0))&&[x.pin,x.name,x.pid,x.person].some(v=>String(v??'').toLowerCase().includes(term)))
  .sort((a,b)=>String(a[sort.value]??'').localeCompare(String(b[sort.value]??''),'th',{numeric:true}));
  const card=x=>x.hascard==null?'เครื่องยังไม่รายงานสถานะบัตร':x.hascard?'มีบัตร':'ไม่มีบัตร';
  $('#dir-export').onclick=()=>scannerCSV([['PIN','ชื่อบนเครื่อง','สิทธิ์','รหัสบุคลากร','ชื่อในทะเบียน','บัตร'],...rows.map(x=>[x.pin,x.name,deviceRoles[x.role]||'ไม่ระบุ',x.pid||'',x.person||'',card(x)])],'roster-'+sn);
  root.classList.toggle('mb-compact',pref('rosterLayout.'+sn)==='compact');
  root.innerHTML='<p>'+rows.length+' รายการ</p>'+rows.map(x=>'<details class="mb-row"><summary><span class="mb-identity"><b>'+e(x.pin)+'</b><strong>'+e(x.name||'ไม่มีชื่อ')+'</strong></span></summary><p>'+e(deviceRoles[x.role]||'ไม่ระบุสิทธิ์')+'<br>'+e(x.pid?x.pid+' '+x.person:'ยังไม่พบในทะเบียน')+'<br>'+card(x)+'<br>ลายนิ้วมือ · '+e(fingerSummary(x))+'</p>'+
  (index==='0'?personActions(x,writable):'')+'</details>').join('');
 };
 filter.oninput=draw;view.onchange=draw;sort.onchange=()=>{pref('deviceOrder',sort.value);draw()};draw();
}
async function removePerson({pin}){
 const sn=selectedSN,c=await scanner('read',{serial:sn}),d=await scanner('users',{serial:sn});
 const person=d.users.find(x=>x.pin===pin);
 if(!d.complete||!c.enabled||!c.online||person?.role!==0||!(/^[1-9]\d{0,8}$/.test(pin))||!(Date.now()-Date.parse(d.synced)<120000))throw Error('อ่านรายชื่อใหม่ภายใน 2 นาที เลือกเฉพาะผู้ใช้ทั่วไป');
 hubRevision=c.revision;
 scannerScreen('ตรวจสอบก่อนลบผู้ใช้',form('remove-one',
 '<section class="mb-id"><strong>'+e(person.name)+' · PIN '+e(pin)+'</strong><p>'+e(c.label)+' · '+e(sn)+'</p></section>'+
 '<p class="error">การลบผู้ใช้จากเครื่องจะลบลายนิ้วมือ ใบหน้า และภาพผู้ใช้ที่ผูกไว้ด้วย ต้องลงทะเบียนใหม่หากกู้คืนไม่ได้ รายงาน CSV ใช้กู้คืนชีวมิติไม่ได้</p><p>คำสั่งนี้ไม่ลบบุคลากรหรือเวลาที่รับไว้ใน TimeFlow</p>'+
 '<input type="hidden" name="snapshot" value="'+e(d.snapshot)+'"><input type="hidden" name="before" value="'+e(person.name||'')+'">'+
 field('พิมพ์ PIN อีกครั้ง','repeat','','text','required autocomplete="off" inputmode="numeric"')+
 field('พิมพ์ SN ของเครื่อง','confirm','','text','required autocomplete="off"')+
 '<label class="option"><input type="checkbox" required name="backup">สำรองข้อมูลที่ต้องเก็บแล้ว</label><label class="option"><input type="checkbox" required name="erase">ยอมรับการลบข้อมูลผู้ใช้นี้จากเครื่อง</label>','ตรวจทานและส่งคำสั่งลบ'),{page:'removePerson',sn,pin});
}
async function personOnScanner({pin}={}){
 const sn=selectedSN;
 const c=await scanner('read',{serial:sn});
 const directory=await scanner('users',{serial:sn});
 const old=directory.users.find(x=>x.pin===pin);
 const {plan}=await scanner('plan',{serial:sn});
 const dept=plan?.departments.find(z=>z.id===plan.members.find(x=>x.id===pin)?.dept);
 if(!directory.complete||!c.enabled||!c.online||(pin&&!editablePerson(old)))throw Error('กรุณาอ่านรายชื่อใหม่ก่อนบันทึก');
 hubRevision=c.revision;
 scannerScreen(pin?'แก้ไข · '+pin:'ผู้ใช้ใหม่',form(pin?'rename-device-user':'add-device-user',
 '<p>'+e(c.label)+' · '+e(sn)+'</p><p>ใช้รหัสบุคลากรหรือ PIN ที่จับคู่แล้ว ไม่ส่งรหัสผ่าน เลขบัตร ลายนิ้วมือ หรือใบหน้า</p>'+
 '<input type="hidden" name="snapshot" value="'+e(directory.snapshot)+'"><input type="hidden" name="before" value="'+e(old?.name||'')+'">'+
 field('เลขที่ผู้ใช้ (PIN)','pin',pin||'','text','required inputmode="numeric" pattern="[0-9]{1,9}" '+(pin?'readonly':''))+
 field('ชื่อ','name',old?.name||'','text','required maxlength="17"')+
 '<dl class="mb-person-fields"><dt>กำหนดสิทธิ์</dt><dd>'+e(deviceRoles[old?.role??0])+'</dd><dt>แผนกใน TimeFlow</dt><dd>'+e(dept?.name||'ยังไม่กำหนด')+'</dd><dt>วิธีตรวจสอบ</dt><dd>ตรวจที่เครื่อง</dd><dt>ลายนิ้วมือ</dt><dd>'+e(pin?fingerSummary(old):'รอลงทะเบียน')+'</dd><dt>บัตร</dt><dd>'+(old?.hascard==null?'ยังไม่มีข้อมูล':old.hascard?'มีบัตร':'ไม่มีบัตร')+'</dd></dl>'+
 '<p>'+(pin?'ส่งเฉพาะการแก้ชื่อ เลือกลงทะเบียนนิ้ว ใบหน้า หรือบัตรจากหน้าผู้ใช้ทั้งหมด':'เพิ่มผู้ใช้แล้วให้อ่านรายชื่อใหม่ก่อนลงทะเบียนนิ้ว ใบหน้า หรือบัตร')+'</p>'+
 '<p>ใช้ภาษาไทย อังกฤษ ตัวเลข จุด ขีด และเว้นวรรค รวมไม่เกิน 17 ตัวอักษร การลงทะเบียนชีวมิติต้องใช้ตัวบุคคลที่เครื่อง</p>'+
 field('พิมพ์ SN เพื่อยืนยัน','confirm','','text','required autocomplete="off"'),'ตรวจสอบและส่งคำสั่ง'),{page:'devicePerson',sn,pin});
}
async function requestRoster(){
 const note=$('#directory-note'),sn=selectedSN,epoch=scannerEpoch;
 if(!note||note.dataset.busy)return;
 const menu=scannerRoute?.page==='userMenu';
 const current=()=>epoch===scannerEpoch&&sn===selectedSN&&note.isConnected;
 const buttons=document.querySelectorAll('#scanner-page [data-act="requestRoster"]');
 const add=$('#scanner-page [data-act="newScannerUser"]');
 function setButton(label,busy){
  for(const button of buttons){
   button.disabled=busy;
   button.classList.toggle('spinning',busy);
   button.innerHTML=icon('refresh')+e(label);
  }
 }
 note.dataset.busy='1';
 if(menu&&add)add.disabled=true;
 setButton('กำลังเชื่อมต่อ…',true);
 note.textContent='กำลังเชื่อมต่อเครื่องสแกน… กรุณารอสักครู่';
 let retry='ลองอีกครั้ง';
 try{
  let c=await scanner('read',{serial:sn});
  for(let i=0;menu&&current()&&c.enabled&&!c.online&&i<4;i++){
   note.textContent=c.label+' · กำลังรอเครื่องออนไลน์… ระบบจะลองเชื่อมต่ออีกครั้งอัตโนมัติ';
   await new Promise(resolve=>setTimeout(resolve,5000));
   if(!current())return;
   c=await scanner('read',{serial:sn});
  }
  if(!current())return;
  hubRevision=c.revision;
  if(!c.enabled){
   note.textContent=c.label+' · ปิดรับเวลาอยู่ กรุณาเปิดรับเวลาในเมนูเครื่องก่อน';
   return;
  }
  const pending=c.jobs.find(j=>j.kind==='roster'&&!j.cancelled&&!j.expired&&j.ack==null);
  if(menu&&!c.online){
   note.textContent=c.label+' · เครื่องออฟไลน์ กรุณาตรวจไฟและเครือข่ายของเครื่อง แล้วลองอีกครั้ง';
   return;
  }
  note.textContent=c.label+' · กำลังรอเครื่องส่งรายชื่อ…';
  setButton('กำลังอ่านรายชื่อ…',true);
  const result=pending||await scanner('roster',{serial:sn,revision:c.revision});
  for(let i=0;i<18;i++){
   if(!current())return;
   if(i||!pending)await new Promise(resolve=>setTimeout(resolve,4000));
   if(!current())return;
   if(document.hidden)continue;
   const x=await scanner('users',{serial:sn});
   if(!current())return;
   if(String(x.snapshot)!==String(result.id))continue;
   if(!x.complete){
    note.textContent=c.label+' · อ่านได้ '+x.users.length+' คน กำลังรอรายชื่อที่เหลือ…';
    continue;
   }
   if(!menu)return remotePeople({index:scannerRoute.index});
   const latest=await scanner('read',{serial:sn});
   if(!current())return;
   hubRevision=latest.revision;
   const ready=latest.online&&latest.enabled;
   add.disabled=!ready;
   note.textContent=latest.label+' · อ่านรายชื่อครบแล้ว '+x.users.length+' คน'+(ready?'':latest.enabled?' · เครื่องออฟไลน์':' · ปิดรับเวลาอยู่');
   if(ready)retry='อ่านรายชื่ออีกครั้ง';
   return;
  }
  note.textContent='ยังไม่ได้รับรายชื่อครบ กรุณาตรวจประวัติคำสั่งหรือลองอีกครั้ง';
 }catch(error){
  if(!current())return;
  if(error.code==='expired')return fail(error);
  note.textContent=error.message||'เชื่อมต่อเครื่องไม่ได้ กรุณาลองอีกครั้ง';
 }finally{
  delete note.dataset.busy;
  if(note.isConnected)setButton(retry,false);
 }
}
const toolLabels={reloadoptions:'โหลดค่าตั้งใหม่จากเครื่อง',enrollcard:'เริ่มลงทะเบียนบัตร',enrollfp:'เริ่มลงทะเบียนนิ้ว',enrollface:'เริ่มลงทะเบียนใบหน้า',sendnew:'ขอรายการใหม่',auditday:'เทียบจำนวนสแกน',resync:'ขอซิงก์เวลาและข้อมูล',clearlog:'ลบบันทึกเวลาทั้งหมดในเครื่อง',revokeadmin:'ถอนสิทธิ์ผู้ดูแลเครื่อง',server:'เปลี่ยน Server Address'};
function toolButton(kind,pin=''){
 return btn('remoteTool',toolLabels[kind],kind==='enrollfp'?'finger':kind==='enrollface'?'user':'refresh','quiet','data-kind="'+kind+'" data-pin="'+e(pin)+'"');
}
const fingerNames=['นิ้วก้อยซ้าย','นิ้วนางซ้าย','นิ้วกลางซ้าย','นิ้วชี้ซ้าย','นิ้วโป้งซ้าย','นิ้วโป้งขวา','นิ้วชี้ขวา','นิ้วกลางขวา','นิ้วนางขวา','นิ้วก้อยขวา'];
function fingerSummary(x){
 const ids=x?.fingers||[];
 return ids.length?ids.length+' นิ้ว · หมายเลข '+ids.join(', '):'ยังไม่พบเลขนิ้วที่เครื่องรายงาน';
}
function fingerPicker(registered=[]){
 const used=new Set(registered);
 const hand=right=>{
  const side=right?'มือขวา':'มือซ้าย';
  return '<div class="fp-hand"><div class="fp-drawing'+(right?' fp-right':'')+'"><div class="fp-palm" aria-hidden="true"></div>'+
   (right?[5,6,7,8,9]:[0,1,2,3,4]).map(id=>{
    const taken=used.has(id);
    const title=id+' '+fingerNames[id]+(taken?' ลงทะเบียนแล้ว':'');
    return '<label class="fp-digit fp-slot-'+id+(taken?' fp-used':'')+'" title="'+title+'"><input type="radio" name="fid" required '+(taken?'disabled ':'')+'value="'+id+'" aria-label="'+title+'"><span aria-hidden="true"><b>'+id+'</b></span></label>';
   }).join('')+'</div><strong>'+side+'</strong></div>';
 };
 return '<fieldset class="fp-pick"><legend>เลือกนิ้วที่ต้องการบันทึก</legend><div class="fp-hands">'+hand(false)+hand(true)+'</div><div class="fp-key"><span>ลงทะเบียนแล้ว</span><span>กำลังเลือก</span></div><p class="fp-read">'+(used.size?'ลงทะเบียนแล้ว '+used.size+' นิ้ว · '+registered.join(', '):'ยังไม่พบเลขนิ้วที่เครื่องรายงาน')+'</p><output id="fp-choice" aria-live="polite">'+(used.size===10?'ลงทะเบียนครบทั้ง 10 นิ้วแล้ว':'แตะหมายเลขที่ต้องการลงทะเบียน')+'</output><small>สีขาวคือช่องที่ยังไม่พบข้อมูล กรุณาตรวจที่เครื่องก่อนบันทึก</small></fieldset>';
}
const biometricEnrollment=kind=>kind==='enrollfp'||kind==='enrollface';
async function remoteTool({kind,pin}){
 const sn=selectedSN,c=await scanner('read',{serial:sn});
 if(!c.enabled||!c.online)throw Error('ต้องเปิดรับเวลาและรอให้เครื่องออนไลน์ก่อน');
 if(!Object.hasOwn(toolLabels,kind))return;
 hubRevision=c.revision;
 let fields='<p>'+e(c.label)+' · SN '+e(sn)+'</p>';
 if(['enrollfp','enrollface','enrollcard'].includes(kind)){
   const roster=await scanner('users',{serial:sn});
   const user=roster.users.find(x=>x.pin===pin&&editablePerson(x));
   if(!user||!roster.complete||(kind==='enrollcard'&&user.hascard!==false))throw Error('ต้องอ่านรายชื่อจากเครื่องใหม่');
   fields+='<div class="mb-row"><strong>'+e(user.name)+' · PIN '+e(pin)+'</strong><p>'+(kind==='enrollcard'?'ให้เจ้าของ PIN แตะบัตรที่เครื่องเมื่อขึ้นหน้าลงทะเบียน ตรวจว่าไม่มีบัตรเดิมก่อนส่ง คำสั่งนี้ไม่มีตัวเลือกป้องกันการเขียนทับ ระบบจะอ่านสถานะบัตรกลับโดยไม่เก็บเลขบัตร':'ให้เจ้าของ PIN อยู่หน้าเครื่องและพร้อมสแกน อุปกรณ์ต้องรองรับคำสั่งนี้ ระบบส่งคำสั่งโดยปิดการเขียนทับข้อมูลเดิม')+'</p></div>'+
    '<input type="hidden" name="snapshot" value="'+roster.snapshot+'"><input type="hidden" name="pin" value="'+e(pin)+'">'+
    (kind==='enrollfp'?fingerPicker(user.fingers):'')+
    '<label class="option"><input type="checkbox" required>ตรวจตัวบุคคลและรหัสตรงกันแล้ว</label>';
 }else if(kind==='clearlog'){
   fields+='<p class="warning">ลบบันทึกเวลา<strong>ทั้งหมด</strong>ในเครื่อง กู้คืนในเครื่องไม่ได้ ลายนิ้วมือ ใบหน้า และรายชื่อไม่ถูกลบ ข้อมูลที่เซิร์ฟเวอร์รับแล้วยังอยู่</p><p>เครื่องรายงาน '+e(c.info?.['รายการลงเวลา']??'–')+' รายการ เมื่อ '+thai(c.info?.optionsAt,'stamp')+' · ต้องอ่านข้อมูลเครื่องภายใน 5 นาที ระบบจะไม่ส่งคำสั่งหากเครื่องมีรายการมากกว่าที่เซิร์ฟเวอร์รับไว้ (จำนวนเท่ากันยังไม่ยืนยันว่าเป็นรายการเดียวกันทั้งหมด)</p><label class="option"><input type="checkbox" required>ส่งออกหรือตรวจข้อมูลแล้ว และต้องการลบ</label>';
 }else if(kind==='revokeadmin'){
   const roster=await scanner('users',{serial:sn});
   const admins=roster.users.filter(x=>x.role>0&&/^\d{1,9}$/.test(x.pin));
   if(!roster.complete)throw Error('กรุณาอ่านรายชื่อจากเครื่องใหม่ก่อน');
   if(!admins.length)throw Error('ไม่พบผู้ดูแลในเครื่อง');
   fields+='<label for="f-pin">ผู้ดูแลที่จะถอนสิทธิ์</label><select id="f-pin" name="pin" required>'+admins.map(x=>'<option value="'+e(x.pin)+'">'+e(x.pin+' · '+(x.name||'ไม่มีชื่อ'))+'</option>').join('')+'</select><input type="hidden" name="snapshot" value="'+roster.snapshot+'">'+
    (admins.length===1?'<p class="warning">นี่คือผู้ดูแลคนเดียวของเครื่อง หลังถอนสิทธิ์ <strong>ใครก็เข้าเมนูเครื่องได้</strong> รวมถึงลบข้อมูลทั้งหมด</p>':'')+
    '<p>ผู้ใช้จะกลายเป็นผู้ใช้ทั่วไป ตรวจชื่อ บัตร และรหัสผ่านบนเครื่องหลังดำเนินการ</p><label class="option"><input type="checkbox" required>เข้าใจผลและต้องการถอนสิทธิ์</label>';
 }else if(kind==='server'){
   fields+='<p class="warning">ถ้าเครื่องรับค่าผิด เครื่องจะหลุดจากระบบและ<strong>แก้จากระยะไกลไม่ได้</strong> ควรส่งเมื่อมีคนไปแก้ที่เครื่องได้</p><p>เมื่อเครื่องตอบรับ ระบบจะสั่งรีสตาร์ตต่อ คำสั่งรอส่ง 2 นาที ตรวจสถานะออนไลน์หลังจากนั้น</p><label for="f-target">ปลายทาง</label><select id="f-target" name="target" required><option value="">เลือกปลายทาง</option><option value="relay">ที่อยู่ใหม่ (ไม่ขึ้นกับ IP โรงเรียน)</option><option value="direct">ที่อยู่เดิม (Supabase)</option></select>';
 }else if(kind==='auditday'){
   fields+=field('วันที่ตรวจสอบ','day',today(),'date','required min="'+c.since+'" max="'+today()+'"')+'<p>เปรียบเทียบจำนวนรายการทั้งวันกับข้อมูลที่รับแล้ว จำนวนเท่ากันยังไม่ยืนยันว่าครบทุกคน</p>';
 }else if(kind==='reloadoptions'){
   fields+='<p>ขอให้เครื่องโหลดการตั้งค่าที่มีอยู่ใหม่ (RELOAD OPTIONS) เมื่อเครื่องตอบรับ ระบบจะอ่านข้อมูลด้วย INFO อีกครั้ง ไม่มีการคืนค่าโรงงาน</p>';
 }else if(kind==='resync'){
   fields+='<p>ขอให้เครื่องโหลดค่าการส่งข้อมูลใหม่และรับเวลาเซิร์ฟเวอร์เขตไทย เครื่องอาจส่งประวัติซ้ำ ระบบตรวจข้อมูลซ้ำก่อนบันทึก โปรดตรวจเวลาบนจอหลังดำเนินการ</p>';
 }else fields+='<p>ขอให้เครื่องตรวจและส่งข้อมูลใหม่ที่ยังค้างอยู่ ตรวจผลในประวัติคำสั่งและรายการลงเวลา</p>';
 if(!biometricEnrollment(kind)&&!['auditday','sendnew'].includes(kind))fields+=field('พิมพ์ SN เพื่อยืนยัน','confirm','','text','required autocomplete="off"');
 scannerScreen(toolLabels[kind],form('device-tool',fields,'ส่งคำสั่ง'),{page:'remoteTool',sn,kind,pin});
 if(kind==='enrollfp'&&!$('#device-tool [name=fid]:enabled'))$('#device-tool button[type=submit]').disabled=true;
 if(kind==='enrollfp')$('#device-tool .fp-pick').onchange=ev=>{
  const id=ev.target.value;
  $('#fp-choice').textContent='เลือก '+fingerNames[id]+' · หมายเลข '+id;
 };
}
async function mbPage({index}){
 if(index==='0')return userMenu();
 if(index==='1')return remotePeople({index});
 const sn=selectedSN,c=await scanner('read',{serial:sn});
 if(sn!==selectedSN)return;
 hubRevision=c.revision;
 const [symbol,title,path,page,rows]=deviceMenus[index];
 let tools=guideFor(index);
 const planning=['6','7','8'].includes(index);
 if(['5','8','11'].includes(index))tools+=btn('reconcile','ตรวจผู้ที่ไม่มีรายการและดึงซ้ำ','search','wide');
 if(planning)tools+=planPanel(index);
 if(['2','3','4','13'].includes(index))tools+='<p>เครื่องที่รองรับจะส่งค่ากลับเมื่อเชื่อมต่อ ADMS ใหม่ แก้ไขได้เฉพาะค่าที่อ่านได้ภายใน 10 นาที หากไม่มีค่า ให้เลือกขอซิงก์แล้วกลับมาอ่านอีกครั้ง</p>';
 if(index==='4'||index==='13')tools+=toolButton('resync');
 if(['2','3','4','13'].includes(index)&&c.enabled)tools+='<div class="buttons">'+toolButton('reloadoptions')+scanBtn('inspect','ติดตามคำสั่ง',sn)+'</div>';
 if(['5','10'].includes(index))tools+=btn('mbPage','ส่งออกรายชื่อและสิทธิ์ CSV','users','wide','data-index="1"');
 if(['2','12','13'].includes(index))tools+=deviceHealth(c);
 if(index==='9'||index==='12')tools+=localTest(index);
 if(index==='5'&&c.enabled)tools+='<div class="buttons">'+btn('scanInfo','อ่านข้อมูลเครื่องใหม่','refresh','quiet')+btn('mbPage','อ่านรายชื่อจากเครื่อง','users','quiet','data-index="0"')+toolButton('clearlog')+toolButton('revokeadmin')+scanBtn('inspect','ติดตามคำสั่ง',sn)+'</div>';
 if(index==='2')tools+=scanBtn('configure','การรับข้อมูลของ TimeFlow',sn)+(c.enabled?toolButton('server'):'');
 if(['2','3','5','8','10','11','12','13'].includes(index)){
  tools+='<div class="buttons">'+(['2','3','12'].includes(index)?toolButton('resync'):'')+toolButton('sendnew')+toolButton('auditday')+'</div>';
 }
 if(index==='3')tools+=btn('mbPage','เลือกบุคลากรเพื่อลงทะเบียนบัตร ใบหน้า หรือนิ้ว','users','wide','data-index="0"');
 if(index==='3')tools+='<p>เวลาไทยขณะเปิดหน้า '+thai(new Date(),'stamp')+' น.</p>';
 if(['5','8','10','11'].includes(index))tools+=btn('mbRecords','ค้นหาข้อมูลที่รับแล้ว','search','primary')+scanBtn('inspect','ขอข้อมูลย้อนหลัง',sn);
 if(index==='13'){
  let admins;
  try{const roster=await scanner('users',{serial:sn});if(roster.snapshot)admins=roster.users.filter(x=>x.role>0).length;}catch{}
  if(sn!==selectedSN)return;
  tools+=systemInfo(c,sn,admins);
 }
 if(['2','12','13'].includes(index))tools+='<p>การเชื่อมต่อ '+(c.online?'ออนไลน์':'รอสัญญาณ')+' · เครื่องรายงาน '+thai(c.updated,'stamp')+'</p>'+(index==='13'?'':mbInfo(c));
 if(['2','3','4','12','13'].includes(index)&&c.enabled)tools+=btn('scanInfo','อ่านข้อมูลเครื่องใหม่','refresh','wide');
 scannerScreen(title,'<div class="buttons">'+mbBack()+'</div><p>'+e(sn)+' · คู่มือ MB10-VL หน้า '+page+'</p>'+tools+
 (index==='13'?[]:rows).map(([en,th,desc,keys])=>'<section class="scanner"><h3>'+e(th)+'</h3>'+(keys?'':'<small>ยังไม่มีคำสั่งระยะไกลที่ยืนยันได้</small><br>')+'<small>ที่เครื่อง · M/OK › '+e(path)+' › '+e(en)+'</small><p>'+e(desc)+'</p>'+(keys||[]).map(key=>mbOption(c,key)).join('')+'</section>').join(''),{page:'section',sn,index});
 if(planning)await mountPlan(index,sn);
 if($('#mb-health-export'))$('#mb-health-export').onclick=()=>scannerCSV([['รายการ','ค่าที่อ่านได้'],['SN',sn],['วันที่',today()],...Object.entries(c.info||{}).filter(([k])=>k!=='optionTimes')],'device-'+sn);
 if($('#mb-check-export'))$('#mb-check-export').onclick=()=>scannerCSV([['เครื่อง','วันที่','ตรวจที่ตัวเครื่อง','ผลตรวจ'],...Array.from(document.querySelectorAll('#mb-local select')).map(x=>[sn,today(),x.dataset.item,x.value])],'test-'+sn);
}
async function mbEdit({key}){
 const sn=selectedSN,c=await scanner('read',{serial:sn});
 if(!c.enabled||!c.online||sn!==selectedSN)throw Error('ต้องเปิดรับเวลาและเชื่อมต่อเครื่องก่อน');
 const restart=key===undefined;
 const [name,min,max]=restart?['รีสตาร์ตเครื่อง']:deviceOptions[key];
 const before=c.info?.[key];
 if(!restart&&(before==null||!(Date.now()-Date.parse(c.info?.optionTimes?.[key])<600000)))throw Error('โปรดอ่านข้อมูลเครื่องใหม่');
 hubRevision=c.revision;
 scannerScreen(name,form(restart?'mb-restart':'mb-write','<p>เครื่อง '+e(c.label)+' · '+e(sn)+'</p>'+
 (restart?'<p>เครื่องจะหยุดรับสแกนชั่วคราว โปรดตรวจว่าไม่มีผู้ใช้งาน</p>':'<p>ค่าเดิม '+e(before)+' · เครื่องอาจไม่รองรับการเขียนค่านี้ ระบบจะขออ่านซ้ำหลังเครื่องตอบรับ</p><input type="hidden" name="key" value="'+e(key)+'"><input type="hidden" name="before" value="'+e(before)+'">'+field(name+' ('+min+'–'+max+')','value',before,'number','min="'+min+'" max="'+max+'" required'))+
 field('พิมพ์ SN เพื่อยืนยัน','confirm','','text','required autocomplete="off"'),'ยืนยันส่งคำสั่ง'),{page:'edit',sn,key});
}
const mbGuide=[
 ['23–28','ID 1–9 หลัก ห้ามซ้ำ แก้ไม่ได้หลังลงทะเบียน|ชื่อไม่เกิน 17 ตัวอักษร · แผนก · บทบาท · รูปผู้ใช้|ยืนยันด้วยใบหน้า นิ้ว บัตร รหัสผ่าน หรือ ID และแบบผสมตามเครื่อง|ค้นด้วยรหัส นามสกุล หรือชื่อเต็ม|ลบทั้งผู้ใช้ หรือเลือกเฉพาะนิ้ว ใบหน้า หรือรหัสผ่าน|Display Style เลือกการแสดงรายชื่อ'],
 ['29–30','Normal User ใช้ยืนยันตัวตน · Super Admin จัดการเครื่อง|กำหนดบทบาทเองได้ 3 แบบ และสิทธิ์ผู้ลงทะเบียน|เปิดใช้บทบาท → ตั้งชื่อ → เลือกเมนูและเมนูย่อย → มอบหมายใน All Users'],
 ['31–36','Ethernet ตั้ง IP, Mask, Gateway, DNS, DHCP และพอร์ต TCP|PC Connection ตั้ง Device ID 1–254 และ Comm Key 1–6 หลักที่เครื่องเท่านั้น|Wi-Fi ค้นหาเครือข่ายหรือเพิ่ม SSID เอง ตั้ง DHCP หรือ IP คงที่|ADMS เลือกโดเมนหรือ IP พอร์ต และ Proxy คง HTTPS สำหรับ TimeFlow|Network Diagnosis ระบุ IP ปลายทางเพื่อทดสอบจากเครื่อง'],
 ['37–42','ตั้งวันที่ เวลา รูปแบบวันที่ และระบบ 24 ชั่วโมง|กันบันทึกซ้ำ 1–999999 นาทีตามคู่มือ ขอบเขตทางไกลอาจแคบกว่า|เตือนพื้นที่คงเหลือ ปิดหรือ 1–9999 รายการ · ลบวนรอบ ปิดหรือ 1–999 รายการ|ข้อความยืนยัน 1–9 วินาที · เทียบใบหน้าทุก 0–9 วินาที|ใบหน้า 1:N และ 1:1 เกณฑ์ระดับกลาง 46 และ 40 · เกณฑ์ลงทะเบียนซ้ำ|มุมก้มเงย มุมหมุน คุณภาพ ขนาดขั้นต่ำ ไฟ LED และความไวต่อการเคลื่อนไหว|ตรวจใบหน้าจริง เกณฑ์การตรวจ NIR และอัลกอริทึม|นิ้ว 1:N และ 1:1 ระดับกลาง 35 และ 15 · ความไวต่ำ กลาง สูง · จำนวนครั้งที่ลองซ้ำ|ภาพนิ้ว แสดงตอนลงทะเบียน ตอนตรวจสอบ ทั้งสอง หรือซ่อน|รีเซ็ตคืนการตั้งค่า เก็บข้อมูลผู้ใช้และเวลาปัจจุบัน · อัปเกรดผ่าน USB'],
 ['43–48','ภาษา ภาพพื้นหลัง รูปแบบจอหลัก|ออกจากเมนู 60–99999 วินาที · เริ่มและเปลี่ยนภาพสไลด์ 3–999 วินาที · พักเครื่อง 1–999 นาที หรือปิด|เสียงพูด เสียงปุ่ม และระดับเสียง|เพิ่ม แก้ ลบกริ่ง · เปิดใช้ เวลา วันซ้ำ เสียง และระยะเวลาดัง|สถานะลงเวลา ปิด เลือกเอง อัตโนมัติ ผสม คงค่าที่เลือก หรือล็อกค่า|แสดงสถานะ 5–999 วินาที · บังคับเลือกสถานะหลังยืนยัน|กำหนดปุ่มลัดเปิดเมนูหรือเปลี่ยนสถานะ และเวลาสลับ'],
 ['49–50','ลบบันทึกเวลาตามช่วงหรือทั้งหมด|ลบข้อมูลทั้งหมด|ถอนสิทธิ์ผู้ดูแล|ลบภาพพื้นหลัง|ลบภาพพักหน้าจอ'],
 ['51–54','เครื่องออกเลขแผนกตามลำดับ|เปลี่ยนชื่อและเลือกกะใน Dept. Lists|ลบได้เฉพาะแผนกที่เพิ่มจาก 8 แผนกแรก'],
 ['55–62','ตั้งเกณฑ์สายและกลับก่อน กะเริ่มต้น เสาร์และอาทิตย์|แก้ชื่อและเวลาได้ 24 กะ รวม 2 กะเดิม กะละ 3 ช่วง|จัดตามแผนกหรือเพิ่ม แก้ และลบตารางรายบุคคล โดยคง ID เดิม'],
 ['63–68','SSRTemplateS.xls รวมตาราง สถิติ รายการเวลา ข้อยกเว้น และบัตรลงเวลา|ดาวน์โหลด AttSettingE.xls จากเครื่อง แก้กะและตาราง 31 วัน แล้วนำกลับผ่าน USB|ตารางจากไฟล์มีลำดับความสำคัญสูงกว่า ตรวจรูปแบบเวลาก่อนนำเข้า|ตั้งค่ารายงานบัตรและแยก Device ID'],
 ['69–70','ปลดกลอน 1–10 วินาที หรือ 0 เพื่อปิด|หน่วงเซนเซอร์ 1–255 วินาที|เซนเซอร์ ไม่มี ปกติเปิด หรือปกติปิด|หน่วงเตือน 1–999 วินาที และเสียงเตือนที่เครื่อง'],
 ['71–72','ส่งออกเวลา หรือข้อมูลผู้ใช้รวมลายนิ้วมือและใบหน้า|นำเข้าผู้ใช้ ภาพหน้าจอพัก และภาพพื้นหลังทีละภาพหรือทั้งหมด|เข้ารหัสข้อมูลลงเวลา · ตรวจว่าไม่ได้เปิดลบข้อมูลหลังส่งออก'],
 ['73','ค้นโดย User ID แล้วระบุช่วงเวลาเพื่อดูรายละเอียดรายการบนเครื่อง'],
 ['74–75','Test All ทดสอบต่อเนื่อง|LCD ตรวจแถบสี ขาว ดำ|Voice ฟังเสียง|Keyboard กดเทียบปุ่มบนจอ|Fingerprint Sensor วางนิ้วดูภาพ|Face ตรวจความชัดกล้อง|Clock RTC เทียบนาฬิกาจับเวลา'],
 ['75','ความจุผู้ใช้ ผู้ดูแล รหัสผ่าน นิ้ว ใบหน้า และรายการเวลา|รุ่น SN, MAC, แพลตฟอร์ม อัลกอริทึมใบหน้าและนิ้ว และ MCU|เวอร์ชันเฟิร์มแวร์']
];
function guideFor(i){
 const [pages,items]=mbGuide[i];
 return '<details class="mb-guide"><summary>ตัวเลือกบนเครื่อง · คู่มือหน้า '+pages+'</summary><ul>'+items.split('|').map(t=>'<li>'+e(t)+'</li>').join('')+'</ul><small>รายการที่ไม่มีปุ่มส่งคำสั่งต้องดำเนินการที่เครื่อง</small></details>';
}
function planPanel(index){
 return '<section class="scanner mb-plan"><h2>ตารางงานใน TimeFlow</h2><p>บันทึกแยกตามเครื่อง ใช้ตรวจเวลาในรายงานเมนูนี้เท่านั้น ไม่มีการเขียนทับกะบนเครื่องหรือรายงานเดิม</p><div class="buttons">'+['6','7','8'].filter(i=>i!==index).map(i=>btn('mbPage',deviceMenus[i][1],deviceMenus[i][0],'quiet','data-index="'+i+'"')).join('')+'</div><div id="mb-plan">กำลังอ่านตาราง…</div></section>';
}
function validPlan(t){
 if(!t||typeof t.rules!=='object'||Array.isArray(t.rules)||!['members','shifts','departments'].every(k=>Array.isArray(t[k])&&new Set(t[k].map(x=>x.id)).size===t[k].length&&t[k].every(x=>/^\d{1,20}$/.test(x.id)&&Object.values(x).every(y=>typeof y==='string'&&y.length<=80)))||!t.rules||Object.values(t.rules).some(x=>typeof x!=='string')||t.shifts.length>24)throw Error('รูปแบบตารางไม่ถูกต้อง');
 if(t.dates!==undefined){
  if(!Array.isArray(t.dates)||new Set(t.dates.map(x=>x.id+'@'+x.day)).size!==t.dates.length)throw Error('ตารางรายวันซ้ำ');
  for(const x of t.dates){
   if(!/^\d{1,20}$/.test(x.id)||!/^\d{4}-\d\d-\d\d$/.test(x.day)||!Number.isFinite(Date.parse(x.day))||new Date(x.day).toISOString().slice(0,10)!==x.day||(x.shift!=='off'&&!t.shifts.some(s=>s.id===x.shift)))throw Error('ตรวจวันและกะรายบุคคลที่ผูกอยู่');
  }
 }
 for(const x of t.shifts){
  let end='';
  for(let j=1;j<=3;j++){
   const a=x['a'+j],b=x['b'+j];
   if(j>1&&!a&&!b)continue;
   if(![a,b].every(v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v))||a>=b||a<end||(j===3&&!x.a2))throw Error('กรอกช่วงเวลาเรียงกันภายในวันเดียว เริ่มก่อนเลิก และไม่ซ้อนกัน');
   end=b;
  }
 }
 for(const m of [...t.members,...t.departments,t.rules]){
  if(m.shift&&!t.shifts.some(x=>x.id===m.shift))throw Error('กะนี้ยังถูกใช้งาน หรือไม่พบในตาราง');
  if(m.dept&&!t.departments.some(x=>x.id===m.dept))throw Error('แผนกนี้ยังมีสมาชิก หรือไม่พบในตาราง');
 }
 return t;
}
async function mountPlan(index,sn){
 const root=$('#mb-plan');
 let {plan,rev}=await scanner('plan',{serial:sn});
 if(!root?.isConnected)return;
 plan=validPlan(plan||{departments:[],members:[],shifts:[],rules:{}});
 const people=index==='6'?[]:(await scanner('users',{serial:sn})).users;
 const opts=(label,k,rows,v,none='ไม่กำหนด')=>'<label>'+label+'<select name="'+k+'"><option value="">'+none+'</option>'+rows.map(x=>'<option value="'+e(x.id)+'" '+(v===x.id?'selected':'')+'>'+e(x.id+' · '+x.name)+'</option>').join('')+'</select></label>';
 const shift=x=>opts('กะ','shift',plan.shifts,x.shift);
 const input=(l,k,x,ty='text',attrs='')=>'<label>'+l+'<input name="'+k+'" type="'+ty+'" value="'+e(x[k]||'')+'" '+attrs+'></label>';
 const editor=(k,x={},label='เพิ่มรายการ')=>{
  const fields=k==='rules'?opts('จัดตารางตาม','mode',[{id:'person',name:'รายบุคคล'}],x.mode,'แผนก')+'<p>กะเริ่มต้นสำหรับบุคคลที่ยังไม่ได้จัดกะ</p>'+shift(x)+input('ผ่อนผันมาสาย (นาที)','late',x,'number','min="0" max="1440"')+input('ผ่อนผันกลับก่อน (นาที)','early',x,'number','min="0" max="1440"')+['sat','sun'].map((d,i)=>'<label><input type="checkbox" name="'+d+'" '+(x[d]?'checked':'')+'> ทำงานวัน'+(i?'อาทิตย์':'เสาร์')+'</label>').join(''):
  k==='members'?(x.id?'<p>PIN '+e(x.id)+'</p>':opts('ผู้ใช้บนเครื่อง','id',people.map(z=>({id:String(z.pin),name:z.name||z.person||''})),'','เลือก PIN'))+opts('แผนก','dept',plan.departments,x.dept)+shift(x):
  input('ชื่อ','name',x,'text','required maxlength="48"')+(k==='departments'?shift(x):[1,2,3].map(j=>'<div class="mb-pair">'+input('เข้า '+j,'a'+j,x,'time',j===1?'required':'')+input('ออก '+j,'b'+j,x,'time',j===1?'required':'')+'</div>').join(''));
  return '<details><summary>'+e(label)+'</summary><form data-group="'+k+'" data-id="'+e(x.id||'')+'">'+fields+'<button type="submit" class="button primary">บันทึกใน TimeFlow</button>'+(x.id&&!(k==='departments'&&Number(x.id)<=8)&&!(k==='shifts'&&Number(x.id)<=2)?'<label><input type="checkbox" name="remove"> ลบรายการนี้เมื่อบันทึก</label>':'')+'</form></details>';
 };
 function dateEditor(){
  const lines=(plan.dates||[]).slice().sort((a,b)=>a.day.localeCompare(b.day));
  return '<details><summary>จัดกะหรือวันหยุดรายวัน · '+lines.length+'</summary><p>เลือกได้ครั้งละ 31 วัน ค่าเฉพาะวันมีผลก่อนกะประจำและวันหยุดเสาร์อาทิตย์ในรายงาน TimeFlow</p><form data-group="dates">'+opts('ผู้ใช้','id',people.map(z=>({id:String(z.pin),name:z.name||z.person||''})),'','เลือก PIN')+input('เริ่ม','start',{start:today()},'date','required')+input('สิ้นสุด','end',{end:today()},'date','required')+opts('ใช้กะ','shift',[...plan.shifts,{id:'off',name:'หยุด'},{id:'reset',name:'กลับไปใช้กะประจำ'}],'','เลือกกะ')+'<label><input type="checkbox" required> ยืนยันแทนค่ารายวันในช่วงที่เลือก</label><button type="submit" class="button primary">บันทึกใน TimeFlow</button></form>'+lines.map(z=>'<div class="mb-row">'+e(z.day)+' · PIN '+e(z.id)+' · '+e(z.shift==='off'?'หยุด':plan.shifts.find(v=>v.id===z.shift)?.name||z.shift)+'</div>').join('')+'</details>';
 }
 function render(note=''){
  const group=(k,title,add)=>'<h3>'+title+' · '+plan[k].length+'</h3>'+plan[k].map(x=>editor(k,x,(k==='members'?'PIN ':'')+x.id+' · '+(x.name||people.find(z=>String(z.pin)===x.id)?.name||'')+(x.a1?' '+x.a1+'–'+x.b1:'')+(x.shift?' · กะ '+x.shift:''))).join('')+editor(k,{},add);
  root.innerHTML='<p role="status">'+e(note)+'</p>'+(index==='6'?'<p>ลำดับ 1–8 สงวนไว้ตามคู่มือ แก้ชื่อและกะได้</p>'+group('departments','แผนก','เพิ่มแผนก'):index==='7'?editor('rules',plan.rules,'กฎการลงเวลาและวันทำงาน')+'<p>สูงสุด 24 กะ กะละ 3 ช่วงภายในวันเดียว กะ 1–2 แก้ไขได้</p>'+group('shifts','กำหนดกะ','เพิ่มกะ')+group('members','จัดตารางบุคคล','จับคู่ PIN กับแผนกและกะ')+dateEditor():'<p>เลือกค้นหาข้อมูลที่รับแล้วเพื่อดูรายงานตามกะ</p>')+
  '<details><summary>สำรองและนำเข้าตาราง TimeFlow</summary><button type="button" class="button" id="plan-export">ดาวน์โหลด JSON</button><form data-group="import"><label>ไฟล์จากเครื่องเดียวกัน<input required type="file" accept=".json"></label><label><input type="checkbox" required> ยืนยันแทนที่ตารางในแอป</label><button type="submit" class="button">นำเข้า</button></form></details>';
  root.querySelector('#plan-export').onclick=()=>{
   const l=document.createElement('a');l.download='TimeFlow-'+sn+'.json';l.href=URL.createObjectURL(new Blob([JSON.stringify({sn,plan})],{type:'application/json'}));l.click();setTimeout(()=>URL.revokeObjectURL(l.href),30000);
  };
 }
 render();
 root.onsubmit=async ev=>{
  ev.preventDefault();ev.stopPropagation();
  if(root.inert)return;
  const f=ev.target,{group:k,id}=f.dataset,x=Object.fromEntries(new FormData(f));
  root.inert=true;
  try{
   let next=structuredClone(plan);
   if(k==='import'){
    const file=f.querySelector('input').files[0];
    if(file.size>200000)throw Error('ไฟล์ใหญ่เกินกำหนด');
    const doc=JSON.parse(await file.text());
    if(doc.sn!==sn)throw Error('หมายเลขเครื่องไม่ตรง');
    next=doc.plan;
   }else if(k==='dates'){
    if(!x.id||!x.shift||x.end<x.start||new Date(x.end)-new Date(x.start)>30*86400000)throw Error('เลือกผู้ใช้ กะ และช่วงวันที่ไม่เกิน 31 วัน');
    next.dates=(plan.dates||[]).filter(z=>z.id!==x.id||z.day<x.start||z.day>x.end);
    if(x.shift!=='reset')for(let dt=new Date(x.start);dt<=new Date(x.end);dt.setUTCDate(dt.getUTCDate()+1))next.dates.push({id:x.id,day:dt.toISOString().slice(0,10),shift:x.shift});
   }else if(k==='rules')next.rules=x;
   else{
    const arr=next[k];
    if(x.name!==undefined&&!(x.name=x.name.trim()))throw Error('ระบุชื่อ');
    let num=1;while(arr.some(v=>v.id===String(num)))num++;
    x.id=id||(k==='members'?x.id:String(num));
    if(!x.id||(!id&&arr.some(v=>v.id===x.id)))throw Error('เลือก PIN ที่ยังไม่ได้จัดตาราง');
    next[k]=id?arr.flatMap(v=>v.id!==id?[v]:x.remove?[]:[x]):[...arr,x];
   }
   if(!root.isConnected||selectedSN!==sn)return;
   const result=await scanner('saveplan',{serial:sn,rev,plan:validPlan(next)});
   if(result.rev!==rev+1)throw Error('อ่านตารางใหม่ก่อนบันทึก');
   plan=result.plan;rev=result.rev;render('บันทึกใน TimeFlow แล้ว · รุ่น '+rev);
  }catch(err){root.querySelector('[role=status]').textContent=err.message}
  finally{root.inert=false;root.querySelector('[role=status]').scrollIntoView({block:'center'})}
 };
}
function rosterAudit(users,rows){
 const map=new Map(users.map(x=>[String(x.pin),{name:x.person||x.name||'',pid:x.pid||'',n:0,review:0}]));
 for(const r of rows){
  const pin=String(r.pin);
  if(!map.has(pin))map.set(pin,{name:r.name||'',pid:r.person||'',n:0,review:0});
  const x=map.get(pin);
  if(r.result==='ok')x.n++;else x.review++;
 }
 return [...map].map(([pin,x])=>[pin,x.pid,x.name,x.n,x.review,x.review?'รอตรวจข้อมูล':!x.n?'ไม่มีรายการ':x.n===1?'สแกนครั้งเดียว':'หลายรายการ']);
}
async function reconcile({key=today()}={}){
 const sn=selectedSN,c=await scanner('read',{serial:sn});
 hubRevision=c.revision;
 const day=key||today();
 const status=c.jobs.find(j=>j.kind==='auditday'&&j.first_day===day);
 const portal=await scanner('records',{serial:sn,day});
 const roster=await scanner('users',{serial:sn});
 const rows=portal.rows;
 const full=rows.length<=2000;
 const matrix=full?rosterAudit(roster.users,rows):[];
 const count=status?.details?.device;
 const valid=Number.isInteger(count);
 const missing=matrix.filter(x=>x[5]==='ไม่มีรายการ').length;
 const header=['PIN','รหัส','ชื่อ','รับสำเร็จ','รอตรวจ','ผล'];
 scannerScreen('ตรวจสอบรายการลงเวลา',mbBack()+form('mb-audit',field('วันที่ตรวจสอบ','day',day,'date','required min="'+c.since+'" max="'+today()+'"'),'ดูข้อมูล')+
 '<div class="mb-id"><strong>'+thai(day)+' · '+e(sn)+'</strong><p>Cloud '+(full?rows.length:'เกิน 2,000')+' รายการ · เครื่อง '+(valid?count+' รายการ':'ยังไม่มีผลเทียบ')+'</p>'+
 (status?'<p>'+e(thai(status.created,'stamp'))+' · '+e(valid&&full?(count===rows.length?'จำนวนเท่ากัน ยังต้องตรวจรายบุคคล':count>rows.length?'Cloud น้อยกว่า '+(count-rows.length)+' รายการ':'Cloud มากกว่า '+(rows.length-count)+' รายการ'):jobState(status))+'</p>':'')+'</div>'+
 '<p>จำนวนจากเครื่องเป็นผลตรวจครั้งล่าสุดในประวัติ 30 คำสั่ง หากมีการสแกนเพิ่มให้เทียบใหม่</p>'+
 (c.enabled&&c.online?'<div class="buttons">'+btn('compareDate','เทียบกับเครื่อง','refresh','primary','data-key="'+e(day)+'"')+btn('recoverDate','ดึงซ้ำวันที่เลือก','device','quiet','data-key="'+e(day)+'"')+'</div>':'<p>รอเครื่องออนไลน์และเปิดรับเวลาก่อนสั่งงาน</p>')+
 '<div class="buttons">'+btn('reconcile','อ่านผลล่าสุด','refresh','quiet','data-key="'+e(day)+'"')+scanBtn('inspect','ประวัติคำสั่ง',sn)+'</div>'+
 (full?'<h3>ตรวจเทียบกับรายชื่อปัจจุบัน</h3><p>'+e(roster.synced?thai(roster.synced,'stamp'):'ยังไม่มีรายชื่อ')+' · '+(roster.complete?'ตรวจจำนวนรายชื่อครบ':'รายชื่ออาจไม่ครบหรือเก่า โปรดอ่านใหม่')+'</p>'+btn('mbPage','ตรวจรายชื่อจากเครื่อง','users','quiet','data-index="0"')+
 '<p>ไม่มีรายการ '+missing+' คน · สแกนครั้งเดียว '+matrix.filter(x=>x[5]==='สแกนครั้งเดียว').length+' คน · รอตรวจ '+matrix.filter(x=>x[4]>0).length+' คน</p><p>รวมผู้ดูแลและผู้ที่อาจหยุดงาน ใช้ตรวจข้อมูลเท่านั้น ไม่มีการบันทึกขาดงาน</p>'+
 '<label>กรองผล<select id="audit-filter"><option>ทุกรายการ</option><option>ไม่มีรายการ</option><option>สแกนครั้งเดียว</option><option>รอตรวจข้อมูล</option><option>หลายรายการ</option></select></label><button id="audit-csv" class="button" type="button">ส่งออกผลที่กรอง CSV</button><div id="audit-results"></div>':'<p>เกินขอบเขตการตรวจ 2,000 รายการ กรุณาใช้เมนูค้นหาแยกตาม PIN</p>'),{page:'audit',sn,key:day});
 if(!full)return;
 const select=$('#audit-filter');
 const paint=()=>{
  const filtered=matrix.filter(x=>!select.selectedIndex||select.value===x[5]);
  $('#audit-results').innerHTML='<p>'+filtered.length+' คน</p>'+filtered.map(x=>'<div class="mb-row"><strong>'+e(x[2]||'ไม่พบชื่อ')+'</strong> · PIN '+e(x[0])+'<br>'+e(x[5])+' · รับสำเร็จ '+x[3]+' · รอตรวจ '+x[4]+'</div>').join('');
  $('#audit-csv').disabled=!filtered.length;
  $('#audit-csv').onclick=()=>scannerCSV([header,...filtered],'audit-'+day);
 };
 select.onchange=paint;paint();
}
function recoverDate({key}){
 scannerScreen('ขอรายการสแกนซ้ำ',mbBack()+form('recover-one','<p>'+e(selectedSN)+' · '+thai(key)+'</p><p>เครื่องจะส่งรายการทั้งวันอีกครั้ง ระบบตรวจรายการซ้ำก่อนบันทึก ไม่ลบประวัติบนเครื่อง</p><label class="option"><input type="checkbox" required>ยืนยันวันที่และเครื่องแล้ว</label>','ขอข้อมูลจากเครื่อง'),{page:'recoverDate',sn:selectedSN,key});
}
function mbRecords(){
 scannerScreen('ค้นหาและออกรายงาน',mbBack()+form('mb-records',field('ตั้งแต่วันที่','day',today(),'date','required')+field('ถึงวันที่ (เว้นว่างสำหรับวันเดียว สูงสุด 31 วัน)','until','','date')+field('PIN หรือรหัสบุคลากร (เว้นว่างเพื่อดูทั้งหมด)','pin','','text','inputmode="numeric" maxlength="20"')+'<label>รายงาน<select name="report"><option value="raw">รายการสแกน</option><option value="schedule">ตารางงาน</option><option value="stats">สถิติรายบุคคล</option><option value="exceptions">รายการผิดปกติ</option><option value="card">บัตรลงเวลา</option></select></label>','ค้นหา')+'<div id="mb-list" aria-live="polite"></div>',{page:'records',sn:selectedSN});
}
function shiftReport(p,rows,plan,users){
 const map=new Map(users.filter(x=>!p.pin||String(x.pin)===p.pin||x.pid===p.pin).map(x=>[String(x.pin),x.person||x.name]));
 const logs=new Map(),out=[],rules=plan.rules,stats=new Map();
 for(const x of rows){
  const id=String(x.pin),key=id+'_'+x.scanned.slice(0,10);
  if(!map.has(id))map.set(id,x.name);
  if(!logs.has(key))logs.set(key,[]);
  if(x.result==='ok')logs.get(key).push(x.scanned.slice(11,16));
 }
 const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
 const overrides=new Map((plan.dates||[]).map(x=>[x.id+'@'+x.day,x.shift]));
 const members=new Map(plan.members.map(x=>[x.id,x])),deps=new Map(plan.departments.map(x=>[x.id,x]));
 for(let d=new Date(p.day);d<=new Date(p.until);d.setUTCDate(d.getUTCDate()+1)){
  const day=d.toISOString().slice(0,10),week=d.getUTCDay(),rest=week===6&&!rules.sat||week===0&&!rules.sun;
  for(const [id,name] of map){
   const m=members.get(id),dept=deps.get(m?.dept),override=overrides.get(id+'@'+day),off=override?override==='off':rest,sid=override||(rules.mode==='person'?m?.shift||rules.shift:dept?.shift);
   const work=plan.shifts.find(x=>x.id===sid),times=(logs.get(id+'_'+day)||[]).sort(),first=times[0],last=times.length>1?times.at(-1):'';
   const ranges=work?[1,2,3].filter(j=>work['a'+j]).map(j=>[work['a'+j],work['b'+j]]):[];
   const errors=[];
   if(!times.length&&work&&!off)errors.push('ไม่มีรายการ');
   if(times.length===1)errors.push('สแกนครั้งเดียว');
   if(work&&!off&&first){
    if(mins(first)>mins(work.a1)+Number(rules.late||0))errors.push('สาย');
    if(last&&mins(last)<mins(ranges.at(-1)[1])-Number(rules.early||0))errors.push('กลับก่อน');
   }
   const stat=stats.get(id)||[id,name||'',0,0,0,0,0];
   [!!first,...['สาย','กลับก่อน','สแกนครั้งเดียว','ไม่มีรายการ'].map(t=>errors.includes(t))].forEach((v,i)=>stat[i+2]+=Number(v));
   stats.set(id,stat);
   if(p.report==='stats'||p.report==='exceptions'&&!errors.length)continue;
   const base=[id,name||'',day,dept?.name||'',off?'วันหยุด':work?.name||'ยังไม่จัดกะ',off?'':ranges.map(v=>v.join('–')).join(' / ')];
   out.push(p.report==='schedule'?base:[...base,first||'',last,times.join(' '),errors.join(' ')]);
  }
 }
 if(p.report==='stats')return [['PIN','ชื่อ','วันที่สแกน','สาย','กลับก่อน','ครั้งเดียว','ไม่มีรายการ'],...stats.values()];
 return [['PIN','ชื่อ','วันที่','แผนก','กะ','ช่วงเวลา',...(p.report==='schedule'?[]:['เข้า','ออก','เวลาทั้งหมด','ตรวจสอบ'])],...out];
}
async function mbFind(p){
 p.until=p.until||p.day;p.pin=p.pin.trim();
 if(p.until<p.day||new Date(p.until)-new Date(p.day)>30*86400000)throw Error('เลือกช่วงวันที่เรียงกันไม่เกิน 31 วัน');
 const serial=selectedSN,target=$('#mb-list');
 target.textContent='กำลังค้นหา…';
 try{
 const {rows}=await scanner('records',{...p,serial});
 if(rows.length>2000)throw Error('เกิน 2,000 รายการ กรุณาลดช่วงวันหรือระบุ PIN เพื่อให้ได้ผลครบ');
 let matrix;
 if(p.report==='raw')matrix=[['เวลา','PIN','รหัสบุคลากร','ชื่อ','ผล'],...rows.map(x=>[x.scanned,x.pin,x.person,x.name,x.result])];
 else{
  const {plan}=await scanner('plan',{serial}),{users}=await scanner('users',{serial});
  matrix=shiftReport(p,rows,validPlan(plan||{departments:[],members:[],shifts:[],rules:{}}),users);
 }
 if(!target.isConnected)return;
 target.innerHTML=(p.report==='raw'?'':'<p>ใช้รายชื่อและกะปัจจุบันใน TimeFlow กับเวลาที่รับสำเร็จ เทียบเข้าแรกและออกสุดท้ายของวัน ไม่หักวันลา วันหยุดพิเศษ หรือกะข้ามคืน โปรดตรวจสอบก่อนสรุป</p>')+'<p>'+(matrix.length-1)+' รายการ'+(matrix.length>201?' · แสดง 200 รายการแรก':'')+'</p>'+(matrix.length>1?'<button type="button" id="report-export" class="button primary">ดาวน์โหลด CSV ทั้งหมด</button>':'')+matrix.slice(1,201).map(row=>'<div class="mb-row">'+row.map((v,i)=>v!==''&&v!=null?e(matrix[0][i])+' '+e(String(v)):'').filter(Boolean).join(' · ')+'</div>').join('');
 if(matrix.length>1)target.querySelector('#report-export').onclick=()=>scannerCSV(matrix,p.report+'-'+p.day+'-'+p.until);
 }catch(err){target.textContent=err.message;throw err}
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
function deviceHealth(c){
 const last=c.jobs.find(j=>j.kind==='info'||j.kind==='verify');
 const reported=Object.keys(deviceOptions).filter(k=>c.info?.[k]!=null&&Date.now()-Date.parse(c.info?.optionTimes?.[k])<600000).map(k=>deviceOptions[k][0]);
 return '<section class="scanner"><h3>ตรวจการเชื่อมต่อ ADMS</h3><p>รับเวลา '+(c.enabled?'เปิด':'ปิด')+' · '+(c.online?'พบสัญญาณใน 45 วินาทีล่าสุด':'ขาดสัญญาณ')+'</p><p>อ่านข้อมูลล่าสุด '+(last?e(jobState(last)):'ยังไม่มีผล')+'</p><p>ค่าที่เครื่องรายงานสำหรับแก้ไข '+e(reported.join(' · ')||'ยังไม่พบ')+'</p><button type="button" class="button quiet" id="mb-health-export">ส่งออกข้อมูลเครื่อง CSV</button></section>';
}
function localTest(index){
 const items=index==='9'?['กลอนเปิดและล็อกกลับ','เซนเซอร์สถานะประตู','การหน่วงเวลาเตือน','เสียงเตือน']:['สีจอ LCD','เสียงพูด','แป้นพิมพ์','ภาพจากเซนเซอร์นิ้ว','กล้องใบหน้า','นาฬิกา RTC'];
 return '<details id="mb-local" class="mb-check"><summary>บันทึกผลทดสอบที่ตัวเครื่อง</summary><p>ตรวจอุปกรณ์จริงแล้วเลือกผลแต่ละข้อ ดาวน์โหลดก่อนออกจากหน้านี้ ไม่มีการสั่งเปิดประตูหรือสั่งทดสอบจากระยะไกล</p>'+items.map(t=>'<label>'+t+'<select data-item="'+t+'"><option>ยังไม่ตรวจ</option><option>ผ่าน</option><option>ไม่ผ่าน</option><option>ไม่ได้ติดตั้ง</option></select></label>').join('')+'<button id="mb-check-export" type="button" class="button primary">ดาวน์โหลดผลตรวจ CSV</button></details>';
}
function jobState(j){
 const task=Object.hasOwn(toolLabels,j.kind)||['removeuser','logs','recover','info','option','verify','reboot','roster','adduser','rename','checkuser'].includes(j.kind);

 if(j.kind==='removeuser'&&j.ack==='0')return 'เครื่องตอบรับแล้ว ตรวจรายชื่อที่อ่านกลับก่อนสรุปผล';
 if(j.kind==='enrollcard'&&j.details?.checked)return j.details.cardReadback===true?'อ่านกลับแล้ว พบการผูกบัตร':j.details.cardReadback===false?'อ่านกลับแล้ว ยังไม่มีบัตร':'เครื่องไม่รายงานผลบัตร';
 if(j.kind==='reloadoptions'&&j.details?.readback!=null)return j.details.readback?'โหลดค่าและอ่านข้อมูลกลับแล้ว':'โหลดค่าแล้ว แต่อ่านกลับไม่ได้';
 if(j.kind==='enrollcard'&&j.ack!=null)return ({'0':'รับคำสั่งแล้ว รอตรวจสถานะบัตร','-1':'พารามิเตอร์ไม่ถูกต้อง','-3':'เครื่องไม่อนุญาต','4':'ลงทะเบียนไม่สำเร็จ','5':'หมดเวลาที่เครื่อง','6':'ยกเลิกที่เครื่อง'})[j.ack]||'ผลจากเครื่อง '+j.ack;
 if(j.kind==='rename'&&j.details?.expectedRole===14&&j.details.checked)return j.details.actualRole!==14?'ตรวจสิทธิ์ผู้ดูแลที่เครื่องทันที ยังยืนยันสิทธิ์เดิมไม่ได้':j.details.name===j.details.actual?'ชื่อและสิทธิ์ผู้ดูแลตรงกัน':'ชื่อไม่ตรง สิทธิ์ผู้ดูแลคงเดิม';
 return j.kind==='auditday'&&j.details?.device!=null?'เครื่อง '+j.details.device+' · Cloud '+j.details.cloud+' · '+(j.details.device===j.details.cloud?'จำนวนเท่ากัน':'จำนวนต่างกัน ควรดึงย้อนหลัง'):['adduser','rename'].includes(j.kind)&&j.details?.checked?(j.details.name===j.details.actual?'ตรวจชื่อกลับตรงกัน':'ชื่ออ่านกลับไม่ตรง'):j.kind==='option'&&j.details?.checked?(j.details.actual===j.details.value?'ตรวจสอบค่าใหม่แล้ว':j.details.actual==null?'ยังยืนยันค่าไม่ได้':'ค่าอ่านกลับไม่ตรง') : !task?'บันทึกแล้ว':j.cancelled?'ยกเลิกแล้ว':j.ack!=null?j.ack==='0'?'เครื่องตอบรับ (0)':'เครื่องตอบกลับ '+j.ack:j.expired?'หมดเวลา':j.sent?'รอผลตอบกลับ':'รอส่ง';
}
async function inspect({sn}){
 const c=await scanner('read',{serial:sn});
 selectedSN=sn;hubRevision=c.revision;
 const names={...toolLabels,removeuser:'ลบผู้ใช้จากเครื่อง',roster:'อ่านรายชื่อ',adduser:'เพิ่มผู้ใช้',rename:'แก้ชื่อ',checkuser:'อ่านชื่อกลับ',option:'ตั้งค่าเครื่อง',verify:'ตรวจค่าหลังบันทึก',reboot:'รีสตาร์ต',save:'แก้การตั้งค่า',register:'ลงทะเบียน',cancel:'ยกเลิก',logs:'ขอเวลาย้อนหลัง',recover:'ทบทวนหลังขาดการติดต่อ',info:'ขอข้อมูลเครื่อง'};
 const jobList=items=>items.map(j=>{
 const wait=(Object.hasOwn(toolLabels,j.kind)||['removeuser','logs','recover','info','option','verify','reboot','roster','adduser','rename','checkuser'].includes(j.kind))&&!j.cancelled&&!j.sent&&!j.expired;
 const status=jobState(j);
 return '<section class="scanner"><strong>#'+j.id+' '+e(names[j.kind])+(j.details?.pin?' · PIN '+e(j.details.pin):'')+(j.kind==='option'?' · '+e(deviceOptions[j.details.key]?.[0]||j.details.key)+' '+e(j.details.before)+' → '+e(j.details.value):'')+'</strong><p>'+e(status)+' · '+thai(j.created,'stamp')+'<br>ผู้ดำเนินการ '+e(j.actor)+(j.first_day?'<br>'+thai(j.first_day)+' – '+thai(j.last_day):'')+'</p>'+(j.kind==='auditday'&&j.first_day?btn('reconcile','ดูผลรายบุคคล','search','quiet','data-key="'+e(j.first_day)+'"'):'')+(wait?btn('cancelScan','ยกเลิกคำสั่ง','','quiet','data-id="'+j.id+'"'):'')+'</section>';
 }).join('');
 const jobs=jobList(c.jobs);
 scannerScreen(c.label,'<div class="buttons">'+btn('hub','ทุกเครื่อง')+mbBack()+scanBtn('inspect','รีเฟรช',sn)+'</div><p>SN '+e(sn)+' · วันนี้รับแล้ว '+c.recent+' รายการ</p>'+
 (c.updated?'<p>เครื่องรายงานเมื่อ '+thai(c.updated,'stamp')+'</p><dl>'+Object.entries(c.info).filter(([k])=>!['optionsAt','optionTimes'].includes(k)).map(([k,v])=>'<dt>'+e(k)+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>':'<p>ยังไม่มีข้อมูลรุ่นหรือความจุที่เครื่องรายงาน</p>')+
 (c.enabled?btn('scanInfo','ขอข้อมูลเครื่อง','device','wide')+
 '<div class="buttons">'+toolButton('sendnew')+toolButton('auditday')+'</div><h3>ดึงรายการลงเวลาย้อนหลัง</h3><p>เลือกได้ครั้งละ 30 วัน ตั้งแต่ '+thai(c.since)+' ถึงวันนี้ คำสั่งรอส่งได้ 24 ชั่วโมง</p>'+
 form('scan-logs',field('เริ่มวันที่','from',today(),'date','required min="'+c.since+'" max="'+today()+'"')+field('ถึงวันที่','to',today(),'date','required min="'+c.since+'" max="'+today()+'"'),'ขอข้อมูลย้อนหลัง'):'<p>เปิดรับเวลาในการตั้งค่าเพื่อส่งคำสั่ง</p>')+
 '<h3>ประวัติล่าสุด</h3><p>เครื่องตอบรับเพียงยืนยันผลคำสั่ง กรุณาตรวจจำนวนสแกนในรายงานรายวัน</p>'+'<div id="job-history" aria-live="polite">'+(jobs||'<p>ยังไม่มีคำสั่ง</p>')+'</div>'+
 '<p>เปิดเมนูเครื่องเพื่อดูตัวเลือกที่รองรับ หากคำสั่งหมดเวลา ตรวจสอบที่ตัวเครื่องก่อนสั่งซ้ำ</p>',{page:'commands',sn});
 const box=$('#job-history'),epoch=scannerEpoch;
 const pending=jobs=>jobs.some(j=>!j.cancelled&&!j.expired&&j.ack==null&&!['register','save','cancel'].includes(j.kind));
 if(box&&pending(c.jobs)){
  const tick=async n=>{
   if(!box.isConnected||epoch!==scannerEpoch||sn!==selectedSN||n>36)return;
   if(document.hidden){setTimeout(()=>tick(n+1),5000);return}
   try{
    const latest=await scanner('read',{serial:sn});
    if(!box.isConnected||epoch!==scannerEpoch)return;
    const html=jobList(latest.jobs);
    if(box.innerHTML!==html)box.innerHTML=html;
    if(pending(latest.jobs)||n<3)setTimeout(()=>tick(n+1),5000);
   }catch{if(box.isConnected)box.insertAdjacentHTML('afterbegin','<p>ติดตามผลหยุดชั่วคราว กดรีเฟรชเพื่อตรวจอีกครั้ง</p>')}
  };
  setTimeout(()=>tick(1),5000);
 }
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
        if(biometricEnrollment(kind)){
          if(scannerRoute.page!=='remoteTool'||!selectedSN||scannerRoute.sn!==selectedSN||!p.pin||scannerRoute.pin!==p.pin)
            throw Error('เครื่องหรือ PIN เปลี่ยนไป กรุณาเลือกผู้ใช้อีกครั้ง');
          p.serial=selectedSN;
          p.confirm=selectedSN;
        }else if(p.confirm!==selectedSN)throw Error('SN ไม่ตรงกับเครื่องที่เลือก');
        if(kind==='enrollfp'&&(!/^[0-9]$/.test(p.fid)||!$('#device-tool [name=fid]:enabled:checked')))throw Error('กรุณาเลือกนิ้วที่ต้องการบันทึก');
        if(!reviewScanner('ยืนยัน'+toolLabels[kind]+(kind==='enrollfp'?' '+fingerNames[p.fid]+' (หมายเลข '+p.fid+')':'')+(p.pin?' สำหรับ PIN '+p.pin:'')+(biometricEnrollment(kind)?'':' ที่ '+selectedSN)))return;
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
    case 'remove-one':{
      const pin=scannerRoute?.pin;
      if(scannerRoute?.page!=='removePerson'||scannerRoute.sn!==selectedSN||p.confirm!==selectedSN||p.repeat!==pin||p.backup!=='on'||p.erase!=='on')throw Error('ตรวจสอบ PIN, SN และการยืนยันอีกครั้ง');
      if(!reviewScanner('ยืนยันลบ PIN '+pin+' และข้อมูลชีวมิติบนเครื่อง '+selectedSN+' อย่างถาวร'))return;
      return queueScan('removeuser',{...p,pin});
    }
    case 'mb-audit':return reconcile({key:p.day});
    case 'recover-one':{
      if(scannerRoute?.page!=='recoverDate'||scannerRoute.sn!==selectedSN)throw Error('กรุณาเลือกเครื่องอีกครั้ง');
      const day=scannerRoute.key;
      return queueScan('logs',{from:day,to:day});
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
  database,resetTimes,resetLeaves,resetNotes,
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
  invite:x=>invite(x.pid),hub:hubLogin,userMenu,displayStyle,allDeviceUsers:()=>remotePeople(),removePerson,reconcile,recoverDate,compareDate:({key})=>queueScan('auditday',{day:key}),remoteTool,requestRoster,reloadRoster:()=>remotePeople({index:scannerRoute.index}),newScannerUser:()=>personOnScanner(),renameScannerUser:personOnScanner,mbHome,mbPage,mbRecords,mbEdit:x=>{if(Object.hasOwn(deviceOptions,x.key))return mbEdit(x);},mbRestart:()=>mbEdit({}),configure,inspect,registerScanner,scanInfo:()=>queueScan("info"),cancelScan:x=>queueScan("cancel",{id:x.id}),role:x=>editRole(x.pid),revoke:x=>revoke(x.pid),config:x=>editConfig(x.key),
  'day-detail':x=>go('home',{day:x.date,q:x.pid}),
  'approve-ip':async()=>{
    if(!await load())return;
    const ip=data.hub?.pending;
    if(!ip){toast('ไม่มี IP รออนุมัติ');return;}
    if(!confirm('อนุมัติให้เครื่องสแกนส่งข้อมูลจาก IP '+ip+' ?\n\nกดตกลงเฉพาะเมื่อตรวจด้วย Wi-Fi โรงเรียน (ค้นคำว่า what is my ip) แล้วได้เลขตรงกัน'))return;
    await rpc('network',{ip},token);
    toast('อนุมัติแล้ว รอเครื่องเชื่อมต่อสักครู่');await load();
  },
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
    if((['section','directory','userMenu'].includes(scannerRoute?.page)&&history.state?.from==='menu'&&button.dataset.act==='mbHome')||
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

'use strict';
const $=id=>document.getElementById(id), core=window.CCTVCore, key='xstage-cctv-local-v31';let items=[],run=null;
const text=(tag,s)=>{const e=document.createElement(tag);e.textContent=s;return e};
function note(s){$('scanStatus').textContent=s}
try{const v=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(v))items=v.map(core.normalize).filter(Boolean)}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(items));return true}catch{note('ไม่สามารถบันทึกถาวรในเบราว์เซอร์ รายการอยู่เฉพาะหน้านี้');return false}}
function add(item){const v=core.normalize(item);if(!v)return false;const i=items.findIndex(x=>x.ip===v.ip);if(i>=0){if(items[i].evidence!=='manual'&&v.evidence==='manual')v.evidence=items[i].evidence;items[i]=v}else items.push(v);const ok=save();render();return ok}
function render(){const q=$('search').value.toLowerCase();const grid=$('grid');grid.replaceChildren();const list=items.filter(x=>(x.ip+' '+x.name+' '+x.provider).toLowerCase().includes(q));$('empty').hidden=!!list.length;for(const c of list){const tile=document.createElement('article');tile.className='tile';const screen=text('div','ยังไม่ได้เชื่อม Cloud');screen.className='screen';const del=text('button','ลบรายการ');del.onclick=()=>{if(!confirm('ลบรายการนี้จากเครื่องหรือไม่?'))return;items=items.filter(x=>x.ip!==c.ip);save();render()};const btn=text('button','เปิดภาพสด');btn.disabled=true;tile.append(screen,text('h3',c.name),text('div',c.ip+' · '+c.provider),text('small',c.evidence==='http-onvif'?'ตรวจพบ ONVIF ผ่าน HTTP':c.evidence==='android-rtsp'?'นำเข้าจากตัวค้นหา Android (ต้องทดสอบภาพอีกครั้ง)':'เพิ่มด้วยตนเอง · ยังไม่ยืนยันอุปกรณ์'),btn,del);grid.append(tile)}}
function row(ip){const e=document.createElement('div');e.className='result';const b=text('button','เพิ่มกล้อง');b.onclick=()=>{if(add({ip,evidence:'http-onvif',provider:'ONVIF / RTSP'}))b.textContent='บันทึกในเครื่องแล้ว';else b.textContent='เพิ่มในหน้านี้แล้ว'};e.append(text('span',ip+' · พบ ONVIF ผ่าน HTTP'),b);$('results').append(e)}
async function probe(ip,signal){for(const port of [2020,80]){if(signal.aborted)return false;const ctrl=new AbortController();const abort=()=>ctrl.abort();signal.addEventListener('abort',abort,{once:true});const timer=setTimeout(abort,1800);try{const r=await fetch('http://'+ip+':'+port+'/onvif/device_service',{method:'GET',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',targetAddressSpace:'local',signal:ctrl.signal});const body=await r.text();if(core.classify(r.status,body.slice(0,65536)))return true}catch{}finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}}return false}
$('scanForm').onsubmit=async e=>{e.preventDefault();if(run||!$('consent').checked)return;let ips;try{ips=core.hosts($('network').value)}catch(e){note(e.message);return}const ctrl=new AbortController();run=ctrl;$('scan').disabled=true;$('cancel').disabled=false;$('results').replaceChildren();let next=0,done=0,found=0;note('เริ่มตรวจ '+ips.length+' IP · อนุญาต Local Network หากเบราว์เซอร์ถาม');try{await Promise.all(Array.from({length:Math.min(8,ips.length)},async()=>{while(!ctrl.signal.aborted&&next<ips.length){const ip=ips[next++];const yes=await probe(ip,ctrl.signal);if(ctrl.signal.aborted)return;if(yes){found++;row(ip)}done++;note('ตรวจ '+done+'/'+ips.length+' IP · ยืนยัน ONVIF '+found+' ตัว')}}));note((ctrl.signal.aborted?'หยุดค้นหา':'ค้นหาเสร็จ')+' · ตรวจ '+done+'/'+ips.length+' IP · พบ ONVIF '+found+' ตัว'+(found===0?' · ไม่สามารถสรุปว่ากล้องไม่มีอยู่ เนื่องจาก CORS/สิทธิ์ LAN/RTSP อาจจำกัดการค้นหา':''))}finally{run=null;$('scan').disabled=false;$('cancel').disabled=true}};
$('cancel').onclick=()=>run?.abort();$('manualForm').onsubmit=e=>{e.preventDefault();const ip=$('manualIp').value.trim();if(!core.privateIp(ip)){note('IP ต้องเป็น IPv4 ส่วนตัว');return}if(add({ip,name:$('manualName').value.trim(),provider:$('provider').value,evidence:'manual'}))note('บันทึก '+ip+' ในเบราว์เซอร์แล้ว · ยังไม่ได้เชื่อม Cloud')};
$('layout').onchange=()=>{$('grid').className='grid c'+$('layout').value;const c=$('cloudGrid');if(c)c.className='grid c'+$('layout').value};$('search').oninput=render;
if(location.hash.startsWith('#lan=')){try{const raw=decodeURIComponent(location.hash.slice(5));history.replaceState(null,'',location.pathname+location.search);if(raw.length<5000){const a=JSON.parse(raw);if(Array.isArray(a)&&a.length<=254){const list=a.map(core.normalize).filter(Boolean);if(list.length&&confirm('นำเข้ารายการ '+list.length+' IP จากตัวค้นหาในเครื่องหรือไม่?')){for(const x of list)add(x);note('นำเข้ารายการแล้ว · ยังไม่ได้เชื่อม Cloud')}}}}catch{}}
render();window.addEventListener('pagehide',()=>run?.abort());
;(()=>{
  const build=313,version='3.1.3',status=document.getElementById('updateStatus'),button=document.getElementById('checkUpdate');
  let busy=false;
  async function check(manual=false){
    if(busy)return;busy=true;button.disabled=true;
    if(manual)status.textContent='กำลังตรวจสอบรุ่นล่าสุด...';
    try{
      const u=new URL('./version.json',location.href);u.searchParams.set('_',String(Date.now()));
      const response=await fetch(u,{cache:'no-store',credentials:'same-origin'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const v=await response.json();
      if(!Number.isInteger(v.build)||typeof v.version!=='string'||!/^\d+\.\d+\.\d+$/.test(v.version))throw Error('invalid version');
      if(v.build>build){
        status.textContent='พบรุ่น '+v.version+' · Build '+v.build+' — ';
        const reload=document.createElement('button');reload.type='button';reload.className='version-button';reload.textContent='เปิดรุ่นใหม่';
        reload.onclick=()=>{const page=new URL('./',location.href);page.searchParams.set('build',String(v.build));page.searchParams.set('_',String(Date.now()));location.assign(page.href)};
        status.append(reload);
      }else if(v.build===build&&v.version===version){status.textContent='เป็นรุ่นล่าสุดตามข้อมูลบนเว็บไซต์'}
      else{status.textContent='ข้อมูลเวอร์ชันบนเซิร์ฟเวอร์ยังไม่ตรงกัน · ลองตรวจใหม่'}
    }catch{status.textContent='ยังตรวจสอบรุ่นล่าสุดไม่ได้'}
    finally{busy=false;button.disabled=false}
  }
  button.onclick=()=>check(true);check();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
})();
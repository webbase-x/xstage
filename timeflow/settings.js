import {escape as e} from './logic.js';
import {icon} from './icons.js';

const sections={
  identity:['school_name','signer_name','signer_position'],
  work:['Late','early_leave'],
  leaves:['leave_types'],
  staffing:['vacant_position','government_service']
};
const titles={identity:'โรงเรียนและผู้ลงนาม',work:'เกณฑ์เวลาปฏิบัติงาน',leaves:'ประเภทการลาและภารกิจ',staffing:'อัตรากำลังในรายงาน'};
const time=(raw,fallback)=>/^\d{1,2}:\d\d(:\d\d)?$/.test(raw)?raw.split(':').slice(0,2).join(':').padStart(5,'0'):fallback;
const list=value=>String(value||'').split(',').map(t=>t.trim()).filter(Boolean);
const pairs=raw=>new Map(list(raw).map(pair=>{
  const i=pair.lastIndexOf(':');
  const type=pair.slice(0,i).trim(),n=pair.slice(i+1).trim();
  if(i<1||!type||!/^\d{1,4}$/.test(n))throw new Error('รูปแบบอัตรากำลังเดิมไม่ถูกต้อง กรุณาตรวจข้อมูล TimeFlow');
  return [type,n];
}));
function staffing(d){
  const vacant=pairs(d.cfg.vacant_position), borrowed=pairs(d.cfg.government_service);
  const types=[...new Set([...d.people.map(p=>p.type?.trim()||'ทั่วไป'),...vacant.keys(),...borrowed.keys()])]
    .sort((a,b)=>a.localeCompare(b,'th'));
  if(!types.length||types.some(t=>/[,:<>]/.test(t)))throw new Error('กรุณาตรวจชื่อประเภทบุคลากรในทะเบียนก่อนตั้งค่าอัตรากำลัง');
  return {types,vacant,borrowed};
}
function setting(symbol,title,description,attributes,color='blue'){
  return `<button type="button" class="setting-row" ${attributes}><span class="tile ${color}">${icon(symbol)}</span>
    <span><strong>${e(title)}</strong><small>${e(description)}</small></span>${icon('next')}</button>`;
}
const section=(key,symbol,detail,color)=>setting(symbol,titles[key],detail,`data-act="config" data-key="${key}"`,color);
export function settingsView(d){
  if(d.me.level!==1)return '';
  const {cfg,hub}=d;
  const late=time(cfg.Late,'08:30'),early=time(cfg.early_leave,'16:30');
  const online=hub?.enabled&&hub?.online;
  return `<div class="title row"><div><h1>ตั้งค่าระบบ</h1>
    <p class="muted">${e(cfg.school_name)} · ผู้ดูแลระบบ</p></div>
    <button type="button" data-act="go" data-page="report" class="button quiet">${icon('print')} สรุปรายงาน</button></div>
    <div class="settings-grid">
      <section class="panel"><div class="head"><h2>การลงเวลาและการลา</h2></div>
      ${section('work','clock',`มาสายหลัง ${late} น. · กลับก่อน ${early} น.`)}
      ${section('leaves','leave',list(cfg.leave_types).length+' ประเภท · ใช้ในทะเบียนการลา','violet')}
      ${setting('device','เครื่องสแกน Cloud ADMS',`${online?'ออนไลน์':hub?.enabled?'ออฟไลน์':'หยุดรับข้อมูล'} · สถานะเครื่องและการจับคู่ PIN`,'data-act="go" data-page="device"','teal')}
      ${setting('device','อนุมัติ IP ใหม่ของเครื่องสแกน',hub?.pending?'IP '+hub.pending+' รออนุมัติ':'ไม่มี IP รออนุมัติ','data-act="approve-ip"',hub?.pending?'amber':'teal')}
      </section>
      <section class="panel"><div class="head"><h2>หัวรายงานและข้อมูลบุคลากร</h2></div>
      ${section('identity','file',cfg.signer_name?'ผู้ลงนาม · '+cfg.signer_name:'ชื่อโรงเรียน ชื่อและตำแหน่งผู้ลงนาม','teal')}
      ${section('staffing','users','ตำแหน่งว่างและผู้มาช่วยราชการ แยกตามประเภท')}
      ${setting('lock','สิทธิ์การเข้าถึง','อนุญาตหรือถอนสิทธิ์รายบุคคล','data-act="go" data-page="access"','amber')}
      </section>
      <section class="panel"><div class="head"><h2>บัญชีและอุปกรณ์</h2></div>
      ${setting('file','จัดการฐานข้อมูล','ตรวจสอบและรีเซ็ตการลงเวลา การลา และหมายเหตุ','data-act="database"','teal')}
      ${setting('user','ระดับบัญชีบุคลากร','เลือกรายชื่อแล้วกดแก้ไขเพื่อเปลี่ยนระดับ','data-act="go" data-page="people"')}
      ${setting('bell','การแจ้งเตือนของฉัน','ดูรายการล่าสุดและตั้งค่าการแจ้งเตือนบนเครื่องนี้','data-act="bell"','violet')}
      </section>
      <section class="panel system-note"><div class="head"><h2>ปฏิทินและการพิมพ์</h2></div>
      <div class="setting-info"><span class="tile teal">${icon('calendar')}</span><div><strong>ปี พ.ศ. · เริ่มสัปดาห์วันอาทิตย์</strong>
      <small>ใช้เวลาประเทศไทยทุกหน้าจอ</small></div></div>
      <div class="setting-info"><span class="tile">${icon('print')}</span><div><strong>กระดาษ A4 · TH Sarabun New</strong>
      <small>รายวันแนวตั้ง · สรุปวันลาแนวนอน</small></div></div>
      </section>
    </div><p class="hint">การแก้ข้อมูลโรงเรียน เวลา ประเภทลา อัตรากำลัง และสิทธิ์ มีผลต่อข้อมูล TimeFlow ที่ใช้ร่วมกัน การแจ้งบนอุปกรณ์ใช้เฉพาะบัญชีและเครื่องนี้</p>`;
}
const field=(key,caption,value,attrs='type="text" maxlength="250"')=>
  `<label for="cfg-${key}">${caption}</label><input id="cfg-${key}" name="${key}" value="${e(value)}" ${attrs}>`;
export function configForm(d,section){
  if(d.me.level!==1||!Object.hasOwn(sections,section))throw new Error('ไม่มีสิทธิ์ตั้งค่าหมวดนี้');
  const c=d.cfg;
  let html='';
  switch(section){
    case 'identity':
      html=field('school_name','ชื่อโรงเรียนบนหัวรายงาน',c.school_name,'type="text" maxlength="250" required')+
        field('signer_name','ชื่อผู้ลงนาม',c.signer_name)+field('signer_position','ตำแหน่งผู้ลงนาม',c.signer_position)+
        '<p class="note">ชื่อและตำแหน่งผู้ลงนามจะแสดงท้ายรายงานการลงเวลารายวัน</p>';
      break;
    case 'work':
      html='<div class="grid2"><div>'+field('Late','มาสายหลัง',time(c.Late,'08:30'),'type="time" required')+'</div><div>'+
        field('early_leave','กลับก่อนเวลา',time(c.early_leave,'16:30'),'type="time" required')+'</div></div>'+
        '<p class="note">เกณฑ์นี้ใช้ตรวจสถานะทั้งปัจจุบันและย้อนหลัง แต่ละวันใช้สแกนครั้งแรกเป็นเวลาเข้าและครั้งสุดท้ายเป็นเวลาออก หากสแกนครั้งเดียวจะมีเฉพาะเวลาเข้า</p>';
      break;
    case 'leaves':
      html='<label for="cfg-list">หนึ่งประเภทต่อบรรทัด</label><textarea id="cfg-list" name="types" rows="10" required>'+
        e(list(c.leave_types).join('\n'))+'</textarea><p class="note">รายการที่นำออกจะไม่แสดงในตัวเลือกสำหรับบันทึกใหม่ ประวัติการลาเดิมยังคงอยู่</p>';
      break;
    case 'staffing':{
      const {types,vacant,borrowed}=staffing(d);
      const input=(key,i,caption,num)=>`<label>${caption}<input aria-label="${e(types[i])} ${caption}" type="number" name="${key}${i}" min="0" max="9999" step="1" inputmode="numeric" value="${e(num||0)}" required></label>`;
      html='<p class="note">ระบุจำนวนคนที่ต้องการแสดงท้ายรายงานแต่ละประเภท</p>'+
        types.map((type,i)=>`<fieldset class="staffing"><legend>${e(type)}</legend><div class="grid2">
        ${input('v',i,'ตำแหน่งว่าง',vacant.get(type))}${input('b',i,'มาช่วยราชการ',borrowed.get(type))}
        </div></fieldset>`).join('');
      break;
    }
  }
  return {title:titles[section],html};
}
export function configInput(d,section,p){
  if(d.me.level!==1||!Object.hasOwn(sections,section))throw new Error('ไม่มีสิทธิ์ตั้งค่าหมวดนี้');
  const before=Object.fromEntries(sections[section].map(k=>[k,d.cfg[k]]));
  if(Object.values(before).includes(undefined))throw new Error('ไม่พบการตั้งค่าหมวดนี้ในระบบเดิม กรุณาโหลดข้อมูลใหม่');
  const values={};
  if(section==='staffing'){
    const {types}=staffing(d);
    const format=key=>types.map((type,i)=>{
      const n=p[key+i];
      if(!/^\d{1,4}$/.test(n))throw new Error('จำนวนคนต้องเป็นจำนวนเต็มตั้งแต่ 0 ถึง 9,999');
      return type+':'+Number(n);
    }).join(',');
    values.vacant_position=format('v');values.government_service=format('b');
  }else if(section==='leaves'){
    const items=p.types.split(/[\r\n,]+/).map(x=>x.trim()).filter(Boolean);
    if(!items.length||items.length>100||items.some(x=>x.length>200))throw new Error('ใส่ 1 ถึง 100 ประเภท ประเภทละไม่เกิน 200 ตัวอักษร');
    if(new Set(items).size!==items.length)throw new Error('มีประเภทซ้ำ กรุณาตรวจสอบรายการ');
    values.leave_types=items.join(',');
  }else{
    for(const k of sections[section])values[k]=p[k].trim();
    if(section==='work'&&(!values.Late||!values.early_leave||values.Late>=values.early_leave))
      throw new Error('เกณฑ์มาสายต้องอยู่ก่อนเกณฑ์กลับก่อนเวลา');
    if(section==='identity'&&!values.school_name)throw new Error('กรุณาระบุชื่อโรงเรียน');
  }
  return {section,before,values};
}

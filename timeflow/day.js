import {escape as e,thai,short,isActive,leaveStatus} from './logic.js';
import {manager,admin,btn,options} from './views.js';

// Capture the row selected in the day or month table. All revisions belong to that exact day.
export function dayRecord(d,page,pid,date){
  if(!manager(d)||!['home','history'].includes(page)||page==='history'&&pid!==d.me.pid)
    throw new Error('บัญชีนี้ไม่มีสิทธิ์จัดการรายการดังกล่าว');
  if(!date||date<d.from||date>d.to||page==='home'&&date!==d.from)
    throw new Error('วันที่ไม่อยู่ในช่วงที่เปิดอยู่ กรุณาเลือกวันที่อีกครั้ง');
  const person=d.people.find(x=>x.pid===pid);
  if(!person||!isActive(person,date))throw new Error('วันที่เลือกอยู่นอกช่วงปฏิบัติงาน');
  const same=x=>x.pid===pid&&x.date===date;
  return {pid,date,actor:d.me.pid,person,stamp:d.times.find(same),leave:d.leaves.find(same),
    note:d.notes?.find(same),mayTime:admin(d)&&date<=d.today,types:(d.cfg.leave_types||'').split(',').map(t=>t.trim()).filter(Boolean)};
}
const buttons=save=>`<div class="buttons">${btn('close','ยกเลิก')}<button type="submit" class="button primary">${save}</button></div>`;
export function dayEditor(row){
  const {person,date,stamp,leave,note,mayTime,types}=row;
  const current=leave?'คงเดิม · '+leave.type+' ('+leaveStatus(leave.status)+')':'ไม่ระบุประเภทลา';
  const label='หมายเหตุ / ประเภทลา';
  const tabs=mayTime?`<div class="day-modes" role="group" aria-label="เลือกสิ่งที่ต้องการจัดการ">
    ${btn('edit-note',label,'leave','mode','aria-controls="annotation" aria-pressed="true"')}
    ${btn('edit-time','แก้ไขเวลา','clock','mode','aria-controls="time" aria-pressed="false"')}
  </div>`:`<h3 class="day-only">${label}</h3>`;
  const timeForm=mayTime?`<form id="time" hidden>
    <div class="grid2"><div><label for="f-in">เวลาเข้า</label><input type="time" id="f-in" name="in" step="1" value="${e(stamp?.in)}"></div>
      <div><label for="f-out">เวลาออก</label><input type="time" id="f-out" name="out" step="1" value="${e(stamp?.out)}"></div></div>
    <p class="note">บันทึกเฉพาะเวลาเข้าและออก เมื่อยืนยันแล้ว BioHub จะคงเวลานี้ไว้ และส่งรายการใหม่ของวันนี้ให้ตรวจสอบ</p>
    ${buttons('ยืนยันเวลา')}</form>`:'';
  return `<section class="day-context"><h3>${e(person.name)}</h3><p>${thai(date,'full')}</p>
      <div><span>เข้า <b>${short(stamp?.in)}</b></span><span>ออก <b>${short(stamp?.out)}</b></span></div></section>
    ${tabs}
    <form id="annotation">
      <label for="day-type">ประเภทลา / ภารกิจ</label>
      <select id="day-type" name="type">${options([['',current],...types.map(t=>[t,t])],'')}</select>
      <label for="day-note">หมายเหตุ</label>
      <textarea id="day-note" name="note" rows="3" maxlength="240" placeholder="ระบุข้อความได้สูงสุด 240 ตัวอักษร">${e(note?.note)}</textarea>
      <p class="note">เจ้าของรายการเห็นข้อความใน “เวลาของฉัน” และข้อความจะแสดงในรายงานรายวัน</p>
      <p id="type-hint" class="note" role="status">บันทึกเฉพาะหมายเหตุจะคงเวลาและรายการลาเดิมไว้</p>
      ${buttons('บันทึกหมายเหตุ')}
    </form>${timeForm}`;
}
export function dayCommand(d,row,op,p){
  if(!row||!manager(d)||row.actor!==d.me.pid)throw new Error('ไม่มีสิทธิ์จัดการรายการนี้');
  const base={pid:row.pid,date:row.date};
  if(op==='time'){
    if(!admin(d)||!row.mayTime||row.date>d.today)throw new Error('ไม่มีสิทธิ์แก้ไขเวลานี้');
    if(!p.in&&!p.out)throw new Error('กรุณาระบุเวลาอย่างน้อยหนึ่งช่อง');
    if(p.in&&p.out&&p.in>p.out)throw new Error('เวลาออกต้องไม่ก่อนเวลาเข้า');
    return {...base,in:p.in||'',out:p.out||'',version:row.stamp?.version||null};
  }
  if(op!=='annotation')throw new Error('ไม่พบคำสั่งนี้');
  const note=String(p.note??'').trim();
  if(note.length>240)throw new Error('ระบุหมายเหตุได้สูงสุด 240 ตัวอักษร');
  if(note!==(row.note?.note||'')){
    base.note=note;
    base.noteVersion=row.note?.version||null;
  }
  if(p.type){
    if(!row.types.includes(p.type))throw new Error('กรุณาเลือกประเภทลาในรายการ');
    base.type=p.type;
    base.id=row.leave?.id||null;
    base.version=row.leave?.version||null;
  }else if(!Object.hasOwn(base,'note'))throw new Error('กรุณาระบุหมายเหตุใหม่หรือเลือกประเภทลา');
  return base;
}

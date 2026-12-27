import {escape as e,thai,short,isActive,states,leaveStatus,ledger,summary,unread,attendanceRemark} from './logic.js';
import {icon} from './icons.js';
import {reportView} from './reports.js';
import {settingsView} from './settings.js';
export const pages={
  home:['home','ภาพรวม'],history:['clock','ของฉัน'],
  report:['report','รายงาน'],people:['users','บุคลากร'],device:['device','เครื่องสแกน'],settings:['gear','ตั้งค่า']
};
export const manager = d=>[1,2].includes(d.me.level);
export const admin = d=>d.me.level===1;
export const canSeeGaps=d=>admin(d)||d.me.level===2&&d.me.missing===true;
export function canOpen(d,page){
  if(['device','access','settings'].includes(page))return admin(d);
  if(page==='gaps')return canSeeGaps(d);
  if(page==='report'||page==='people')return manager(d);
  return ['home','history'].includes(page);
}
export const roles = level=>({1:'ผู้ดูแลระบบ',2:'ผู้จัดการ'})[level]||'บุคลากร';
export const btn=(act,label,symbol='',type='',extra='')=>
  '<button type="button" class="button '+type+'" data-act="'+act+'" '+extra+'>'+(symbol?icon(symbol):'')+e(label)+'</button>';
function leaveRows(d,s,own=false){
  return d.leaves.filter(l=>(!own||l.pid===d.me.pid)&&
    (s.page!=='home'||l.date===d.from)&&
    (!s.q||match(d.people.find(p=>p.pid===l.pid),s.q)));
}
function leavePanel(d,s,own=false){
  const items=leaveRows(d,s,own);
  const editable=manager(d);
  const head=own?['วันที่','ประเภท','สถานะ']:['วันที่','ชื่อบุคลากร','ประเภท','สถานะ'];
  if(editable)head.push('จัดการ');
  const rows=items.map(l=>{
    const person=d.people.find(p=>p.pid===l.pid);
    const cells=own?[thai(l.date),e(l.type),badge(leaveStatus(l.status),l.status==='approved'?'complete':l.status==='pending'?'partial':'late')]:
      [thai(l.date),e(person?.name||l.pid),e(l.type),badge(leaveStatus(l.status),l.status==='approved'?'complete':l.status==='pending'?'partial':'late')];
    if(editable)cells.push(circular('edit-leave','edit','แก้ไขรายการลา','data-id="'+e(l.id)+'"'));
    return cells;
  });
  const actions=editable?btn('edit-leave','บันทึกการลา','plus','primary'):'';
  return box(own?'การลาของฉัน':'การลาและภารกิจ',table(head,rows,'ไม่มีรายการลาในช่วงนี้'),actions);
}
export const circular=(act,name,label,extra='')=>btn(act,'',name,'circle','aria-label="'+e(label)+'" title="'+e(label)+'" '+extra);
export const badge=(value,color='')=>'<span class="badge '+color+'">'+e(value)+'</span>';
export const options=(items,v)=>items.map(([k,x])=>'<option value="'+e(k)+'" '+(v===k?'selected':'')+'>'+e(x)+'</option>').join('');
const check=(x,kind)=>x===kind?'active':'';
const empty=(message='ยังไม่มีข้อมูลในช่วงนี้')=>'<div class="empty">'+icon('calendar')+'<p>'+e(message)+'</p></div>';
const name=p=>'<div class="name"><strong>'+e(p.name||p.pid)+'</strong><small>'+e(p.pid)+'</small></div>';
function box(title,body,tools=''){
  return '<section class="panel"><div class="head"><h2>'+e(title)+'</h2>'+tools+'</div>'+body+'</section>';
}
function table(head,rows,placeholder,compactColumns=[]) {
  if(!rows.length)return empty(placeholder);
  const cls=i=>compactColumns.includes(i)?' class="time-extra"':'';
  return '<table><thead><tr>'+head.map((h,i)=>'<th scope="col"'+cls(i)+'>'+e(h)+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((x,i)=>'<td'+cls(i)+' data-label="'+e(head[i])+'">'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function hub(d) {
  if(!d.hub)return badge('ไม่พบเครื่อง','partial');
  return '<span class="status '+(d.hub.enabled&&d.hub.online?'ok':'wait')+'"><span></span>'+
    (!d.hub.enabled?'หยุดรับข้อมูล':d.hub.online?'เครื่องสแกนออนไลน์':'เครื่องสแกนออฟไลน์')+'</span>';
}
export function navigation(data,page) {
  if(page==='access')page='settings';
  if(page==='gaps')page='home';
  const keys=Object.keys(pages).filter(k=>canOpen(data,k));
  return keys.map(k=>btn('go',pages[k][1],pages[k][0],check(page,k),'data-page="'+k+'"'+(k===page?' aria-current="page"':''))).join('');
}
function newIp(d){
  const h=d.hub;
  if(!admin(d)||!h?.enabled||h.online||!h.pending)return '';
  return box('เครื่องสแกนเปลี่ยน IP','<div class="textblock"><p>IP ปัจจุบันของเครื่องสแกน <strong>'+e(h.pending)+'</strong> รออนุมัติ</p><p class="hint">เปิดแอปบน Wi-Fi โรงเรียน ระบบจะอนุมัติให้อัตโนมัติ หรือกดอนุมัติเมื่อยืนยันแล้วว่าเป็น IP ของโรงเรียน</p>'+btn('approve-ip','อนุมัติ IP นี้','check','primary')+'</div>');
}
function heading(title,sub,tool=''){
  return '<div class="title row"><div><h1>'+e(title)+'</h1><p class="muted">'+sub+'</p></div><div class="buttons">'+tool+'</div></div>';
}
function find(s,filters=[]){
  return '<div class="tools"><div class="field">'+icon('search')+'<input aria-label="ค้นหาชื่อหรือรหัสบุคลากร" id="search" type="search" placeholder="ค้นหาชื่อหรือรหัส" value="'+e(s.q)+'"></div>'+
    (filters.length?'<select id="filter" aria-label="กรองรายการ">'+options(filters,s.filter)+'</select>':'')+'</div>';
}
function match(p,q) {
  return !q||((p.name||'')+' '+p.pid).toLowerCase().includes(q.trim().toLowerCase());
}
function info(r){
  const notes=[];
  const automatic=attendanceRemark(r);
  if(automatic)notes.push(e(automatic));
  if(r.l?.status==='rejected'||(r.l?.type==='ยกเว้น'&&r.l.status==='pending'))
    notes.push(e(r.l.type)+' · '+e(leaveStatus(r.l.status)));
  if(r.note&&r.note!==automatic)notes.push('<span class="day-note">'+e(r.note)+'</span>');
  if(r.t?.verified)notes.push('ยืนยันแล้ว');
  return notes.join('<br>')||'—';
}
function timeStatus(r) {
  const main=badge(states[r.kind],r.kind);
  return main+(r.late?' '+badge('มาสาย','late'):'')+(r.early?' '+badge('กลับก่อนเวลา','partial'):'');
}
function reportActions(day=false) {
  return btn('csv','CSV','install')+btn(day?'daily-print':'print','พิมพ์ / PDF','print','quiet');
}
function times(data,rows,personal=false) {
  const editable=manager(data);
  const columns=[personal?'วันที่':'ชื่อบุคลากร','เข้า','ออก','สถานะ','หมายเหตุ'];
  if(editable)columns.push('จัดการ');
  return table(columns,rows.map(r=>{
    const cells=[personal?thai(r.date,'short'):name(r.person),
      '<b class="time">'+short(r.t?.in)+'</b>','<b class="time">'+short(r.t?.out)+'</b>',timeStatus(r),info(r)];
    if(editable)cells.push(btn('manage-day','จัดการ','edit','quiet manage-day',
      'data-pid="'+e(r.pid)+'" data-date="'+e(r.date)+'" aria-haspopup="dialog" aria-label="จัดการ '+e(r.person.name)+' '+e(thai(r.date))+'"'));
    return cells;
  }),personal?'ยังไม่มีประวัติการลงเวลาหรือการลาในเดือนนี้':'ไม่พบรายการที่ตรงกัน',[3,4]);
}
function filtered(s,rows) {
  return rows.filter(r=>match(r.person,s.q)&&(!s.filter||r.kind===s.filter||s.filter==='late'&&r.late||s.filter==='early'&&r.early));
}
const scanRule='แต่ละวันใช้ครั้งแรกเป็นเวลาเข้า และครั้งสุดท้ายเป็นเวลาออก หากสแกนครั้งเดียวจะมีเฉพาะเวลาเข้า';
// This limited activity feed is for display only. The full ledger supplies the times.
function recentScans(d,s,rows){
  const team=s.page==='home'&&admin(d);
  const visible=new Map(rows.filter(r=>team||r.pid===d.me.pid).map(r=>[r.pid+'|'+r.date,r]));
  const items=[];
  for(const x of d.feed||[]){
    if(!['scan','review'].includes(x.kind)||!x.at)continue;
    const r=visible.get(x.pid+'|'+x.at.slice(0,10));
    if(!r)continue;
    const clock=thai(x.at,'clock');
    const status=x.kind==='review'?'รอตรวจสอบ':clock===r.t?.in?.slice(0,8)?'เวลาเข้า':
      clock===r.t?.out?.slice(0,8)?'เวลาออก':'รับแล้ว';
    items.push({at:x.at,person:r.person.name||r.pid,status});
  }
  return items.sort((a,b)=>b.at.localeCompare(a.at));
}
function scanStrip(d,s,rows){
  const item=recentScans(d,s,rows)[0];
  if(!item)return '';
  const team=s.page==='home'&&admin(d);
  const label=team?'สแกนล่าสุด':'สแกนล่าสุดของฉัน';
  return '<button type="button" class="recent-scan" data-act="recent-scans" aria-haspopup="dialog">'+icon('finger')+
    '<span>'+label+' <b class="time">'+thai(item.at,s.page==='history'?'stamp':'clock')+' น.</b>'+
    (team?' · '+e(item.person):'')+' · '+item.status+'</span><strong>ดูประวัติ '+icon('next')+'</strong></button>';
}
export function scanHistory(d,s){
  const rows=ledger(d,s.page==='home');
  const scans=recentScans(d,s,s.page==='home'?filtered(s,rows):rows);
  return '<p>'+scanRule+'</p><p class="note">แสดงเฉพาะรายการที่ตรงกับหน้าที่เปิด จากประวัติสแกนล่าสุดสูงสุด 30 ครั้งใน 7 วัน</p>'+
    (scans.length?scans.map(x=>'<div class="scan-entry"><span><b class="time">'+thai(x.at,'stamp')+' น.</b>'+
      '<small>'+e(x.person)+'</small></span>'+badge(x.status,x.status==='รอตรวจสอบ'?'partial':'complete')+'</div>').join(''):
      empty('ไม่มีรายการสแกนล่าสุดที่ตรงกับหน้านี้'));
}
function dateNav(s) {
  return '<div class="dates">'+circular('prev','back','วันก่อนหน้า')+
    '<input type="date" aria-label="วันที่ลงเวลา" id="day" value="'+e(s.day)+'">'+circular('next','next','วันถัดไป')+'</div>';
}
const monthNav=s=>'<input class="month" aria-label="เลือกเดือน" id="month" type="month" value="'+e(s.month)+'">';
function stats(rows,s){
  return '<div class="stats">'+[['','บุคลากร','users'],['complete','ลงเวลาครบ','check'],['partial','เวลาไม่ครบ','clock'],['empty','ยังไม่ลงเวลา','user'],['leave','ลา / ภารกิจ','leave']]
    .map(([k,label,i])=>'<button class="stat '+(k||'all')+' '+check(s.filter,k)+'" data-act="filter" data-filter="'+k+'" aria-pressed="'+(s.filter===k)+'"><span class="tile">'+icon(i)+'</span><span>'+label+'<strong>'+(k?rows.filter(r=>r.kind===k).length:rows.length)+'</strong></span></button>').join('')+'</div>';
}
const printHeading=(d,title)=>'<div class="print-title"><h2>'+e(d.cfg.school_name)+'</h2>'+e(title)+'</div>';
const sign=d=>'<div class="print-sign">ลงชื่อ ........................................................<br>'+e(d.cfg.signer_name)+'<br>'+e(d.cfg.signer_position)+'</div>';
function overview(d,s,rows) {
  const selected=filtered(s,rows);
  const except=rows.filter(x=>x.kind==='except').length;
  return heading('การลงเวลารายวัน',thai(d.from,'full'),(s.day!==d.today?btn('today','วันนี้','','quiet'):'')+dateNav(s))+
    '<div class="line summary-line">'+hub(d)+'<small>อัปเดต '+thai(s.sync,'clock')+' น.</small>'+
    (canSeeGaps(d)?btn('go','ผู้ไม่มีข้อมูลการลงเวลา','users','link','data-page="gaps"'):'')+'</div>'+newIp(d)+
    stats(rows,s)+printHeading(d,'บัญชีลงเวลา '+thai(d.from,'full'))+
    box('รายการลงเวลา',find(s,[['','ทุกสถานะ'],...Object.entries(states),['late','มาสาย'],['early','กลับก่อนเวลา']])+
      '<div class="results">'+scanStrip(d,s,selected)+times(d,selected)+'</div>',
      '<div class="buttons">'+reportActions(true)+'</div>')+
    leavePanel(d,s)+
    '<p class="hint">นับเฉพาะบุคลากรที่ปฏิบัติงานในวันที่เลือก'+(except?' · ยกเว้น '+except+' คน':'')+' · มาสายหลัง '+e(d.cfg.Late||'08:30')+' น. · กลับก่อน '+e(d.cfg.early_leave||'16:30')+' น. · สถานะเดิมยังคงแสดงในประวัติย้อนหลัง</p>'+sign(d);
}
function personal(d,s,rows){
  const r=rows.find(x=>x.pid===d.me.pid);
  const recent=d.feed.filter(x=>x.pid===d.me.pid).slice(0,5);
  return heading('สวัสดี '+d.me.name,thai(d.today,'full'),hub(d))+
    '<div class="cards"><section class="personal"><div class="head"><h2>เวลาของฉันวันนี้</h2>'+(r?timeStatus(r):'')+'</div>'+
    '<div class="punches"><span>เวลาเข้า<b>'+short(r?.t?.in)+'</b></span><span>เวลาออก<b>'+short(r?.t?.out)+'</b></span></div>'+
    '<p>'+(r?.l||r?.note?info(r):'อัปเดต '+thai(s.sync,'clock')+' น.')+'</p></section>'+
    box('บัญชีของฉัน','<div class="shortcuts">'+btn('go','ดูประวัติลงเวลา','clock','quiet','data-page="history"')+'</div>')+'</div>'+
    leavePanel(d,s,true)+
    box('ความเคลื่อนไหวล่าสุด',scanStrip(d,s,rows)+notifications(d,recent),btn('bell','ดูทั้งหมด','bell','quiet'));
}
function history(d,s,rows){
  const records=rows.filter(r=>r.pid===d.me.pid);
  const counts=summary(d,records).find(x=>x.person.pid===d.me.pid);
  return heading('เวลาของฉัน',e(d.me.name)+' · '+e(d.me.pid),monthNav(s))+
    '<div class="line mini-totals">ลงเวลา '+(counts?.days||0)+' วัน · เวลาไม่ครบ '+(counts?.partial||0)+' วัน · มาสาย '+(counts?.late||0)+' วัน</div>'+
    printHeading(d,'ประวัติการลงเวลา '+d.me.name+' · '+thai(d.from,'month'))+
    box(thai(d.from,'month'),scanStrip(d,s,records)+times(d,records,true),'<div class="buttons">'+
      (manager(d)?btn('pick-day','จัดการวันที่','calendar','quiet','aria-haspopup="dialog"'):'')+reportActions()+'</div>')+
    '<p class="hint">แสดงวันที่มีบันทึกเวลา รายการลงเวลาและหมายเหตุ'+(manager(d)?' · ใช้ “จัดการวันที่” เพื่อเลือกวันที่ยังไม่มีรายการ':'')+'</p>';
}
function people(d,s){
  const selected=d.people.filter(p=>match(p,s.q)&&(!s.filter||isActive(p,d.today)===(s.filter==='active')));
  const columns=['ชื่อบุคลากร','ประเภทบุคลากร','เริ่มงาน','สิ้นสุด','สถานะ'];
  if(admin(d))columns.push('จัดการ');
  return heading('ทะเบียนบุคลากร','ปฏิบัติงานอยู่ '+d.people.filter(p=>isActive(p,d.today)).length+' จาก '+d.people.length+' คน',
      admin(d)?btn('go','จัดการสิทธิ์','lock','quiet','data-page="access"')+btn('person','เพิ่มบุคลากร','plus','primary'):'')+
    box('รายชื่อ',find(s,[['active','กำลังปฏิบัติงาน'],['ended','นอกช่วงปฏิบัติงาน'],['','ทั้งหมด']])+
    '<div class="results">'+table(columns,selected.map(p=>{
      const a=isActive(p,d.today);
      const cells=[name(p),'<div class="job">'+e(p.type||'—')+'</div>',thai(p.start),thai(p.end),
        badge(a?'ปฏิบัติงาน':p.start>d.today?'ยังไม่เริ่มงาน':'สิ้นสุด',a?'complete':'')];
      if(admin(d)){
        cells[0]+='<small>ระดับ '+e(p.level??3)+' · '+roles(p.level)+'</small>';
        cells.push(circular('person','edit','จัดการ '+p.name,'data-pid="'+e(p.pid)+'"'));
      }
      return cells;
    }),'ไม่พบรายชื่อ')+'</div>');
}
const headings=['ชื่อบุคลากร','ลงเวลา','ไม่ครบ','มาสาย','ลา','ไปราชการ','รออนุมัติ'];
const values=x=>[x.days,x.partial,x.late,x.leave,x.duty,x.pending];
export function access(d) {
  const roster=[...d.people].sort((a,b)=>String(a.name).localeCompare(String(b.name),'th'));
  const granted=new Set(d.grants||[]);
  const eligible=roster.filter(p=>p.pid!==d.me.pid);
  const candidates=eligible.map(p=>[p.pid,p.name+' ('+p.pid+')']);
  const roleForm='<form id="role-access" class="access-form">'+
    '<div><label for="rolePerson">ชื่อบุคลากร</label><select id="rolePerson" name="pid" required>'+
    options([['','เลือกบุคลากร'],...candidates],'')+'</select></div>'+
    '<div><label for="roleLevel">ระดับสิทธิ์</label><select id="roleLevel" name="level" required>'+
    options([['','เลือกระดับสิทธิ์'],['1','ระดับ 1 · ผู้ดูแลระบบ'],['2','ระดับ 2 · ผู้จัดการ'],['3','ระดับ 3 · บุคลากร']],'')+'</select></div>'+
    '<p class="note">ระดับ 1 จัดการได้ทุกหน้า · ระดับ 2 ดูรายงานและจัดการลา · ระดับ 3 ดูเฉพาะข้อมูลตนเอง</p>'+
    '<button type="submit" class="button primary" '+(candidates.length?'':'disabled')+'>บันทึกระดับสิทธิ์</button></form>';
  const items=[...granted].map(pid=>{
    const p=roster.find(x=>x.pid===pid);
    const active=p?.level===2;
    return [p?name(p):e(pid), 'ผู้ไม่มีข้อมูลการลงเวลา',
      badge(active?'อนุญาตแล้ว':p?.level===1?'มีสิทธิ์ตามระดับ':'ยังไม่ใช่ระดับ 2',active?'complete':'partial'),
      btn('revoke','ถอนสิทธิ์','','danger','data-pid="'+e(pid)+'"')];
  });
  const form='<form id="grant" class="access-form">'+
    '<div><label for="userSelect">1. เลือกบุคลากรระดับ 2</label><select id="userSelect" name="pid" required>'+
    options([['',eligible.length?'เลือกชื่อบุคลากร':'ไม่มีผู้จัดการที่รอรับสิทธิ์'],...candidates],'')+'</select></div>'+
    '<div><label for="pageSelect">2. หน้าที่อนุญาต</label><select id="pageSelect" name="page"><option value="absent_report.html">ผู้ไม่มีข้อมูลการลงเวลา</option></select></div>'+
    '<button type="submit" class="button primary" '+(candidates.length?'':'disabled')+'>'+icon('lock')+' บันทึกสิทธิ์</button></form>';
  return heading('กำหนดสิทธิ์เข้าถึง','ใช้ระดับบัญชีและสิทธิ์รายบุคคลของ TimeFlow',btn('go','ทะเบียนบุคลากร','users','','data-page="people"'))+
    box('กำหนดชื่อและระดับสิทธิ์',roleForm)+
    box('สิทธิ์รายบุคคล',form)+
    box('รายการสิทธิ์ที่บันทึกไว้',table(['ชื่อบุคลากร','หน้าที่อนุญาต','สถานะ','จัดการ'],items,'ยังไม่ได้กำหนดสิทธิ์รายบุคคล'))+
    box('ระดับสิทธิ์ของบุคลากร',table(['ชื่อบุคลากร','รหัส','ระดับสิทธิ์'],roster.map(p=>[name(p),e(p.pid),badge('ระดับ '+e(p.level??3)+' · '+roles(p.level),p.level===1?'complete':'')]),'ไม่มีรายชื่อบุคลากร'))+
    '<p class="hint">การเปลี่ยนระดับมีผลต่อการเข้าถึงทั้งระบบ บัญชีที่เปลี่ยนระดับจะต้องเข้าสู่ระบบใหม่ ระดับ 1 ผู้ดูแลระบบ · ระดับ 2 ผู้จัดการ · ระดับ 3 บุคลากร</p>';
}
function gaps(d,s){
  const roster=new Map(d.people.map(p=>[p.pid,p]));
  const byId=new Map();
  for(const gap of d.gaps||[]){
    const p=roster.get(gap.pid);
    if(!p||(!s.ack&&gap.ack)||!(match(p,s.q)||(p.type||'').includes(s.q.trim())))continue;
    if(!byId.has(p.pid))byId.set(p.pid,{p,dates:[]});
    byId.get(p.pid).dates.push(gap);
  }
  const list=[...byId.values()].sort((a,b)=>b.dates.length-a.dates.length||String(a.p.name).localeCompare(String(b.p.name),'th'));
  const count=list.reduce((total,x)=>total+x.dates.length,0);
  const rows=list.map(({p,dates})=>'<details class="gap"><summary><strong>'+e(p.name||p.pid)+'</strong> · '+dates.length+' วัน<small>'+e(p.pid)+' · '+e(p.type||'ไม่ระบุประเภท')+'</small></summary>'+
    '<div class="gap-days">'+dates.map(g=>btn('day-detail',thai(g.date)+(g.ack?' · รับทราบแล้ว':''),'calendar','quiet','data-date="'+e(g.date)+'" data-pid="'+e(p.pid)+'"')).join('')+'</div></details>').join('');
  return heading('ผู้ไม่มีข้อมูลการลงเวลา','ตรวจถึง '+thai(d.today,'full'),btn('go','กลับภาพรวม','home','','data-page="home"'))+
    box('รายการตกค้างทั้งหมด',find(s)+'<div class="results"><div class="gap-count">'+list.length+' คน · รวม '+count+' วัน</div>'+
    (rows||empty('ไม่มีรายการตกค้างตามเงื่อนไข'))+'</div>','<label class="option"><input type="checkbox" id="ack" '+(s.ack?'checked':'')+'>แสดงรายการที่รับทราบแล้ว</label>')+
    '<p class="hint">นับเฉพาะวันที่มีบุคลากรประเภทเดียวกันลงเวลาในช่วงที่เจ้าตัวปฏิบัติงาน และยังไม่มีบันทึกเวลาหรือการลา แตะวันที่เพื่อตรวจสอบรายละเอียด</p>';
}
function device(d){
  const h=d.hub;
  const cards='<div class="cards">'+box('สถานะ Cloud ADMS','<dl><dt>ช่องทางรับข้อมูล</dt><dd>HTTPS · Supabase</dd><dt>หมายเลขเครื่อง</dt><dd>•••• '+e(h?.suffix)+'</dd><dt>ติดต่อครั้งล่าสุด</dt><dd>'+thai(h?.seen,'stamp')+'</dd><dt>เริ่มรับข้อมูล</dt><dd>'+thai(h?.start)+'</dd></dl>',hub(d))+
    box('เกณฑ์รับเวลา','<div class="textblock">'+scanRule+'</div>')+'</div>';
  const scanRows=d.scans.map(x=>[thai(x.scanned,'stamp'),e(x.pin),e(d.people.find(p=>p.pid===x.pid)?.name||x.pid),x.result==='ok'?badge('รับแล้ว','complete'):badge('ต้องตรวจสอบ','partial')]);
  const flagged=d.scans.filter(x=>x.result!=='ok');
  const health=box('ตรวจสอบความครบถ้วนของข้อมูล',
    '<div class="stats"><div><strong>'+d.scans.length+'</strong><span>รายการที่รับล่าสุด</span></div><div><strong>'+flagged.length+'</strong><span>รายการต้องตรวจสอบ</span></div></div>'+
    (flagged.length?'<p class="warning" role="status">พบรายการที่ต้องตรวจสอบ '+flagged.length+' รายการ กรุณาตรวจ PIN และทะเบียนบุคลากร แล้วเทียบกับเวลาในภาพรวมก่อนแก้ไข</p>':'<p class="success" role="status">ไม่พบรายการที่ถูกทำเครื่องหมายว่าต้องตรวจสอบในชุดข้อมูลล่าสุด</p>')+
    '<p class="hint">ตัวเลขนี้อ้างอิงเฉพาะประวัติสแกนล่าสุดที่เซิร์ฟเวอร์ส่งมา ไม่ใช่การยืนยันว่าทุกรายการในเครื่องถูกบันทึกลงทะเบียนเวลาแล้ว</p>');
  return heading('เครื่องสแกน','Cloud ADMS · รับข้อมูลตรงจากเครื่องโดยไม่ต้องเปิดคอมพิวเตอร์',btn('hub','จัดการเครื่องสแกน','device','primary'))+newIp(d)+cards+health+
    box('ประวัติสแกนล่าสุด',table(['วันและเวลา','PIN','ชื่อบุคลากร','ผลการรับ'],scanRows,'ยังไม่มีรายการจากเครื่องนี้'),'<small>สูงสุด 30 รายการ</small>')+
    '<p class="hint">รายการที่ต้องตรวจสอบยังคงเวลาเดิมไว้ ตรวจเทียบได้ที่ภาพรวมรายวัน · รายงานฉบับเต็มใช้ข้อมูลจากทะเบียนลงเวลา</p>';
}
export function content(d,s) {
  if(!canOpen(d,s.page))return empty('ไม่มีสิทธิ์เข้าถึงหน้านี้');
  if(s.page==='report')return heading('สรุปรายงาน','เรียกดูและพิมพ์รายงานการลงเวลาและวันลา')+
    reportView(d,s,s.ready&&s.report?.type==='daily'?filtered(s,ledger(d,true)):undefined);
  if(s.page==='access')return access(d);
  if(s.page==='settings')return settingsView(d);
  if(s.page==='gaps')return gaps(d,s);
  const rows=ledger(d,s.page==='home');
  const views={home:manager(d)?overview:personal,history,people,device};
  return views[s.page](d,s,rows);
}
export function exportRows(d,s){
  if(!canOpen(d,s.page))return [];
  const dayReport=s.page==='report'&&s.report?.type==='daily';
  const rows=ledger(d,s.page==='home'||dayReport);
  if(s.page==='report'&&!dayReport)return [['รหัส',...headings],...summary(d,rows).map(x=>[x.person.pid,x.person.name,...values(x)])];
  return [['วันที่','รหัส','ชื่อ','เข้า','ออก','สถานะ','มาสาย','กลับก่อนเวลา','การลา','สถานะการลา','ยืนยันแล้ว','หมายเหตุ','หมายเหตุที่บันทึกเอง'],
    ...filtered(s,s.page==='history'?rows.filter(r=>r.pid===d.me.pid):rows).map(r=>[r.date,r.pid,r.person.name,r.t?.in,r.t?.out,states[r.kind],r.late?'ใช่':'',r.early?'ใช่':'',r.l?.type,leaveStatus(r.l?.status),r.t?.verified?'ใช่':'',attendanceRemark(r),r.note])];
}
export function titleFor(item){
  if(item.kind==='leave'){
    const [type,date,status]=item.detail.split(' · ');
    return type+' '+thai(date)+' · '+leaveStatus(status);
  }
  if(item.kind==='review')return 'มีเวลาสแกนที่ต้องตรวจสอบ';
  if(item.kind==='time')return 'อัปเดตเวลาเข้าออก '+item.detail;
  return 'ได้รับข้อมูลสแกน '+thai(item.at,'clock')+' น.';
}
export function notifications(d,items=d.feed){
  const ids=new Set(unread(d).map(x=>x.id));
  return items.length?'<div class="notices">'+items.map(i=>
    '<button class="notice '+(ids.has(i.id)?'fresh':'')+'" data-act="notice" data-id="'+e(i.id)+'"><span class="tile">'+
    icon(i.kind==='review'?'alert':i.kind==='leave'?'leave':'finger')+'</span><span><strong>'+e(titleFor(i))+
    '</strong><small>'+e(i.name)+' · '+thai(i.at,'stamp')+'</small></span>'+(ids.has(i.id)?'<span class="dot" aria-label="ยังไม่ได้อ่าน"></span>':'')+'</button>').join('')+'</div>':empty('ยังไม่มีการแจ้งเตือนใน 7 วันที่ผ่านมา');
}

export const zone='Asia/Bangkok';
const bkk=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
export const today = (now=new Date())=>bkk.format(now);
export const dateAt = iso=>new Date(iso+'T12:00:00+07:00');
export function shift(iso,days){
  return today(new Date(dateAt(iso).valueOf()+86400000*days));
}
export function monthBounds(month){
  const [y,m]=month.split('-').map(Number);
  return [month+'-01',today(new Date(Date.UTC(y,m,0)))];
}
const formats = {
  day:{day:'numeric',month:'short',year:'numeric'},full:{weekday:'long',day:'numeric',month:'long',year:'numeric'},
  month:{month:'long',year:'numeric'},short:{weekday:'short',day:'numeric',month:'short'},
  clock:{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'},
  stamp:{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}
};
const fmts=Object.fromEntries(Object.entries(formats).map(([k,v])=>[k,new Intl.DateTimeFormat('th-TH-u-ca-buddhist',{...v,timeZone:zone})]));
export function thai(iso,style='day'){
  if(!iso)return '—';
  const d=iso instanceof Date?iso:iso.length===10?dateAt(iso):new Date(iso.replace(' ','T')+(/[Zz]|[+-]\d\d:\d\d$/.test(iso)?'':'+07:00'));
  return Number.isFinite(d.getTime())?fmts[style].format(d):'—';
}
export const escape = value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
export const short = time=>time?.slice(0,5)||'—';
export const isActive = (person,date)=>(!person.start||person.start<=date)&&(!person.end||person.end>=date);
export const states={complete:'ลงเวลาครบ',partial:'เวลาไม่ครบ',empty:'ยังไม่ลงเวลา',leave:'ลา / ภารกิจ',except:'ยกเว้น'};
export const leaveStatus = status=>({approved:'อนุมัติแล้ว',pending:'รออนุมัติ',rejected:'ไม่อนุมัติ'})[status] || status;
// Derived labels never change a saved note or create a leave or absence record.
export function attendanceRemark(row){
  const {l,t,late}=row;
  if(l?.status==='approved'&&l.type&&l.type!=='ลืมลงเวลา')return l.type;
  const parts=[];
  if(l?.status==='pending'&&l.type!=='ยกเว้น')parts.push(l.type+' (รออนุมัติ)');
  if(late)parts.push('มาสาย');
  if(!t?.in&&!t?.out)parts.push('ไม่ลงเวลามา/กลับ');
  else if(!t.in)parts.push('ไม่ลงเวลามา');
  else if(!t.out)parts.push('ไม่ลงเวลากลับ');
  else if(l?.status==='approved'&&l.type==='ลืมลงเวลา')parts.push(l.type);
  return parts.join(' · ');
}
export function evaluated(person,date,t,l,lateLimit,earlyLimit) {
  const leave=l?.status==='approved'&&l.type;
  const recorded=!!(t?.in||t?.out);
  const kind=leave==='ยกเว้น'?'except':leave?'leave':t?.in&&t?.out?'complete':recorded?'partial':'empty';
  const seconds=clock=>{
    const [h,m,s=0]=clock.trim().split(':').map(Number);
    return h*3600+m*60+s;
  };
  const late=Boolean(!leave&&t?.in&&seconds(t.in)>seconds(lateLimit||'08:30'));
  const early=Boolean(!leave&&t?.out&&seconds(t.out)<seconds(earlyLimit||'16:30'));
  return {person,pid:person.pid,date,t,l,kind,late,early,recorded};
}
// Work dates come from the shared ledger. Do not infer absences on days without a record.
export function ledger(data,daily=false) {
  const people=new Map(data.people.map(p=>[p.pid,p]));
  const work=new Map();
  const add=(pid,date,key,value)=>{
    const person=people.get(pid);
    if(!person||!isActive(person,date))return;
    const k=pid+date;
    if(!work.has(k))work.set(k,{person,date});
    if(key)work.get(k)[key]=value;
  };
  if(daily)for(const {pid} of data.people)add(pid,data.from);
  for(const t of data.times)add(t.pid,t.date,'t',t);
  for(const l of data.leaves)add(l.pid,l.date,'l',l);
  for(const n of data.notes||[])add(n.pid,n.date,'note',n);
  return [...work.values()].map(x=>({...evaluated(x.person,x.date,x.t,x.l,data.cfg?.Late,data.cfg?.early_leave),note:x.note?.note||''}))
    .sort((a,b)=>b.date.localeCompare(a.date)||a.pid.localeCompare(b.pid));
}
export function summary(data,rows) {
  const list=new Map(data.people.filter(p=>(!p.start||p.start<=data.to)&&(!p.end||p.end>=data.from))
    .map(person=>[person.pid,{person,days:0,partial:0,late:0,leave:0,duty:0,pending:0}]));
  for(const r of rows) {
    const s=list.get(r.pid);
    if(!s)continue;
    if(r.recorded)s.days++;
    if(r.kind==='partial')s.partial++;
    if(r.late)s.late++;
    if(r.kind==='leave')r.l.type==='ไปราชการ'?s.duty++:s.leave++;
    if(r.l?.status==='pending'&&r.l.type!=='ยกเว้น')s.pending++;
  }
  return [...list.values()];
}
export function parseMapping(text){
  const entries=Object.create(null);
  for(const line of text.split(/\r?\n/)) {
    if(!line.trim())continue;
    const pair=line.trim().match(/^(\d{1,20})\s*=\s*(\d{5})$/);
    if(!pair||entries[pair[1]])throw new Error('ตรวจ PIN ซ้ำหรือรูปแบบการจับคู่ เช่น 1=10001');
    entries[pair[1]]=pair[2];
  }
  return entries;
}
export function csv(matrix){
  const quote=value=>{
    const str=String(value??'');
    return '"'+(/^[\s]*[=+@-]/.test(str)?"'":'')+str.replaceAll('"','""')+'"';
  };
  return '\uFEFF'+matrix.map(row=>row.map(quote).join(',')).join('\r\n');
}
export const unread=data=>data.feed.filter(x=>!data.seen.includes(x.id));
export function news(prev,next){
  if(!prev||prev.me.pid!==next.me.pid)return [];
  return unread(next).filter(x=>!prev.feed.some(y=>x.id===y.id));
}

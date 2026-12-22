import {escape as e,monthBounds,ledger} from './logic.js';
import {months,weekdays,label,stepMonth} from './buddhist.js';
import {icon} from './icons.js';

export const reportTypes={
  daily:'สรุปการลงเวลา (รายวัน)',
  monthly:'บัญชีสรุปวันลา (รายเดือน)',
  range:'สรุปวันลา (กำหนดช่วงวันที่)',
  yearly:'บัญชีวันลาหยุดราชการ (รายปีงบประมาณ)'
};
export function defaults(date){
  const month=date.slice(0,7);
  return {type:'daily',date,month,from:month+'-01',to:date,
    year:Number(date.slice(0,4))+543+(date.slice(5,7)>='10'?1:0)};
}
export function period(q){
  switch(q.type){
    case 'daily':return [q.date,q.date];
    case 'monthly':return monthBounds(q.month);
    case 'yearly':return [(Number(q.year)-544)+'-10-01',(Number(q.year)-543)+'-09-30'];
    case 'range':
      if(!q.from||!q.to||q.to<q.from)throw new Error('วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด');
      if((Date.parse(q.to)-Date.parse(q.from))/86400000>=366)throw new Error('เลือกช่วงรายงานได้ไม่เกิน 366 วัน');
      return [q.from,q.to];
    default:throw new Error('กรุณาเลือกรูปแบบรายงาน');
  }
}
function controls(q,today){
  const current=defaults(today).year;
  const select=(k,v,selected)=>`<option value="${k}" ${String(k)===String(selected)?'selected':''}>${v}</option>`;
  const date=(id,name,text,type='date')=>`<div class="range-field"><label for="${id}">${text}</label>
    <input type="${type}" name="${name}" id="${id}" class="date-picker" required value="${e(q[name])}"></div>`;
  const group=(id,kind,fields)=>`<div id="cg-${id}" class="control-group" ${kind===q.type?'':'hidden'}>${fields}</div>`;
  return `<form class="panel report-filters" id="reportForm" aria-label="เงื่อนไขรายงาน">
    <div class="control-group"><label for="reportType">รูปแบบรายงาน</label>
      <select name="type" id="reportType" class="date-picker">${Object.entries(reportTypes).map(([k,v])=>select(k,v,q.type)).join('')}</select>
    </div>
    ${group('date','daily',date('reportDate','date','เลือกวันที่'))}
    ${group('month','monthly',date('reportMonth','month','ประจำเดือน','month'))}
    ${group('range','range',date('leaveStartDate','from','จากวันที่')+date('leaveEndDate','to','ถึงวันที่'))}
    ${group('year','yearly',`<label for="fiscalYear">ปีงบประมาณ</label><select id="fiscalYear" name="year" class="date-picker">${
      Array.from({length:24},(_,i)=>current+3-i).map(y=>select(y,'พ.ศ. '+y,q.year)).join('')}</select>`)}
    <button class="button primary" type="submit" aria-controls="reportWrapper">${icon('search')} แสดงรายงาน</button>
  </form>`;
}
const digits=x=>String(x).replace(/\d/g,d=>'๐๑๒๓๔๕๖๗๘๙'[d]);
const dash=x=>x||'–';
const collate=new Intl.Collator('th',{numeric:true});
const name=p=>(p.name||p.pid).trim();
const institution=d=>d.cfg.school_name||'โรงเรียนเทศบาล ๑ (ถนนนครนอก)';
function chunk(list,size){
  const groups=[];
  for(let i=0;i<list.length;i+=size)groups.push(list.slice(i,i+size));
  return groups;
}
function sheet(group,css,title,sub,table,after=''){
  return `<div class="sheet-space"><article class="paper ${css}" data-section="${group}">
    <div class="page-num"></div><div class="rpt-header"><h2 class="rpt-title">${e(title)}</h2>${sub.map((line,i)=>`<div class="${i===1&&css.includes('landscape')?'rpt-caption':'rpt-sub'}">${e(line)}</div>`).join('')}</div>
    ${table}${after}</article></div>`;
}
function table(css,header,body){
  return `<table class="rpt-table ${css}"><thead>${header}</thead><tbody>${body}</tbody></table>`;
}
function categoryCount(value,category){
  const raw=String(value||'').split(',').map(s=>s.trim()).find(x=>x.startsWith(category+':'));
  const n=Number(raw?.slice(category.length+1));
  return Number.isFinite(n)&&n>0?n:'–';
}
function dailyFoot(rows,type,cfg){
  const count=fn=>rows.filter(fn).length;
  const late=count(x=>x.late);
  const duty=count(x=>x.kind==='leave'&&x.l.type==='ไปราชการ');
  const absent=count(x=>x.kind==='leave'&&x.l.type!=='ไปราชการ');
  const missing=count(x=>x.kind==='empty'), except=count(x=>x.kind==='except');
  const here=rows.length-absent-missing-except;
  const vacant=categoryCount(cfg.vacant_position??cfg.vacant_positions,type);
  const borrowed=categoryCount(cfg.government_service??cfg.borrowed_staff,type);
  const shortType=type.includes(' ')?type.split(' ')[0]+'ฯ':type;
  const line=(a,b)=>`<div class="summary-row"><span>${a}</span><span>${b}</span></div>`;
  return `<div class="footer-area">
    <div class="summary-block">
    ${line(e(shortType)+' ทั้งหมด '+rows.length+' คน','มาสาย '+dash(late)+' คน')}
    ${line('ตำแหน่งว่าง '+vacant+' คน','ยืมตัวมาช่วยราชการ '+borrowed+' คน')}
    ${line('ไปราชการ '+dash(duty)+' คน','มาปฏิบัติราชการ '+here+' คน')}
    ${line('ไม่มาปฏิบัติราชการ '+dash(absent)+' คน',[missing?'ยังไม่ลงเวลา '+missing+' คน':'',except?'ยกเว้น '+except+' คน':''].filter(Boolean).join(' · '))}
    </div>
    <div class="signature-area">(ลงชื่อ)............................................................<br>
      (${e(cfg.signer_name)})<br>${e(cfg.signer_position)}</div>
  </div>`;
}
function rank(r){
  if(r.t?.in)return 1;
  if(r.t?.out)return 2;
  if(r.kind==='leave')return r.l.type==='ไปราชการ'?3:4;
  return r.kind==='except'?5:6;
}
function sortKey(r){
  return r.t?.in||r.t?.out||(r.kind==='leave'?r.l.type:'');
}
function remark(row) {
  const leave=row.kind==='except'?'ยกเว้น':row.kind==='leave'?row.l.type:
    row.l?.status==='pending'&&row.l.type!=='ยกเว้น'?'รออนุมัติ':'';
  return [leave,row.note].filter(Boolean).join(' · ');
}
function daily(d,rows,scope){
  const byType=new Map();
  for(const row of rows){
    const type=row.person.type?.trim()||'ทั่วไป';
    if(!byType.has(type))byType.set(type,[]);
    byType.get(type).push(row);
  }
  const pages=[];
  const day='วัน'+weekdays[new Date(d.from+'T00:00:00Z').getUTCDay()]+'ที่ '+label(d.from);
  const groups=[...byType.keys()].sort(collate.compare);
  groups.forEach((type,id)=>{
    const group=byType.get(type).sort((a,b)=>rank(a)-rank(b)||collate.compare(sortKey(a),sortKey(b))||collate.compare(name(a.person),name(b.person)));
    const parts=chunk(group,28);
    parts.forEach((part,i)=>{
      const header='<tr><th>ที่</th><th>ชื่อ-สกุล</th><th>ลงเวลามา</th><th>ลงเวลากลับ</th><th>หมายเหตุ</th></tr>';
      const body=part.map((x,j)=>`<tr><td>${i*28+j+1}</td><td class="rpt-name">${e(name(x.person))}</td>
        <td>${e(x.t?.in?.slice(0,5))}</td><td>${e(x.t?.out?.slice(0,5))}</td><td class="rpt-note">${e(remark(x))}</td></tr>`).join('');
      const last=i===parts.length-1;
      const title=[day,institution(d)];
      if(scope)title.push(scope);
      pages.push(sheet('daily-'+id,'portrait'+(last&&part.length>22?' compact':''),'บันทึกการลงเวลาปฏิบัติงานของ'+type,
        title,table('daily-table',header,body),last?dailyFoot(group,type,d.cfg):''));
    });
  });
  return pages;
}

const leaveTypes=['ลาป่วย','ลากิจ','ลาพักผ่อน','ลาคลอดบุตร','ลาไปช่วยเหลือภริยาที่คลอดบุตร',
  'ลาอุปสมบท/ประกอบพิธีฮัจย์','ลากิจส่วนตัวเพื่อเลี้ยงดูบุตร','ลาอื่น ๆ'];
const allTypes=[...leaveTypes,'มาสาย','ขาดราชการ','ไปราชการ'];
const shortType=['ป่วย','กิจ','พักผ่อน','คลอด','ช่วยภริยา','อุปสมบท/ฮัจย์','เลี้ยงดูบุตร','อื่น ๆ'];
function category(value){
  if(value==='ลากิจส่วนตัว')return 'ลากิจ';
  if(['ลาอุปสมบท','ลาประกอบพิธีฮัจย์','ลาไปประกอบพิธีฮัจย์'].includes(value))return leaveTypes[5];
  return allTypes.includes(value)?value:'ลาอื่น ๆ';
}
// Count dates only once. An uninterrupted run of weekend days does not split a leave.
export function daysTimes(dates=[]){
  const sorted=[...new Set(dates)].sort();
  let times=0,previous;
  for(const date of sorted){
    const now=Date.parse(date);
    if(previous===undefined)times++;
    else for(let t=previous+86400000;t<now;t+=86400000){
      if(![0,6].includes(new Date(t).getUTCDay())){times++;break;}
    }
    previous=now;
  }
  return {days:sorted.length,times};
}
function monthKeys(from,to){
  const keys=[];
  for(let m=from.slice(0,7);m<=to.slice(0,7);m=stepMonth(m,1))keys.push(m);
  return keys;
}
export function leaveStats(d,rows) {
  const people=new Map(d.people.filter(p=>(!p.start||p.start<=d.to)&&(!p.end||p.end>=d.from))
    .map(person=>[person.pid,{person,dates:new Map(),numbers:new Map(),days:0,times:0}]));
  const active=new Set(),perMonth=new Map(monthKeys(d.from,d.to).map(m=>[m,new Map()]));
  for(const row of rows) {
    const who=people.get(row.pid);
    const type=row.late?'มาสาย':row.kind==='leave'&&row.l.type!=='ลืมลงเวลา'?category(row.l.type):null;
    if(!who||!type)continue;
    active.add(type);
    if(!who.dates.has(type))who.dates.set(type,new Set());
    who.dates.get(type).add(row.date);
  }
  for(const user of people.values()){
    for(const [type,dates] of user.dates){
      const stats=daysTimes(dates);
      user.numbers.set(type,stats);
      if(leaveTypes.includes(type)){user.days+=stats.days;user.times+=stats.times;}
      for(const date of dates){
        const m=perMonth.get(date.slice(0,7));
        if(m)m.set(type,(m.get(type)||0)+1);
      }
    }
  }
  const peopleSorted=[...people.values()].sort((a,b)=>collate.compare(name(a.person),name(b.person)));
  return {users:peopleSorted,columns:allTypes.filter(k=>active.has(k)),perMonth};
}
const amount=stat=>stat?.days?`${stat.days}(${stat.times})`:'–';
const sum=list=>list.reduce((n,x)=>n+x,0);
function annualSummary(perMonth,columns,year){
  const titles=columns.map(c=>`<th>${c}<br><small>(จำนวนวัน)</small></th>`).join('');
  const header=`<tr><th>ประจำเดือน</th>${titles}<th>รวมทั้งหมด<br><small>(เฉพาะเดือน)</small></th></tr>`;
  const tr=(heading,counts,cls='')=>`<tr class="${cls}"><td class="rpt-name">${heading}</td>${counts.map(n=>`<td>${dash(n)}</td>`).join('')}<td class="sum">${dash(sum(counts))}</td></tr>`;
  let body='';
  for(const [ym,values] of perMonth){
    const [y,m]=ym.split('-').map(Number);
    body+=tr(months[m-1]+' '+String(y+543).slice(-2),columns.map(k=>values.get(k)||0));
  }
  body+=tr('รวมทั้งสิ้น (ปีงบประมาณ)',columns.map(k=>sum([...perMonth.values()].map(m=>m.get(k)||0))),'total-row');
  return sheet('yearly','paper-landscape','ตารางสรุปสถิติวันลาและมาสายรายเดือน (ภาพรวมทั้งโรงเรียน)',
    ['ปีงบประมาณ พ.ศ. '+digits(year)],table('year-stats',header,body),
    '<p class="rpt-explain">หมายเหตุ ตัวเลขในตารางแสดงจำนวนวันแยกตามประเภทในแต่ละเดือน</p>');
}
function regularLeave(d,q,{users,columns,perMonth}){
  if(!users.length)return [];
  const annual=q.type==='yearly',school=institution(d);
  const title=annual?`บัญชีวันลาหยุดราชการของ${school} ปีงบประมาณ พ.ศ. ${digits(q.year)}`:
    'สรุปบัญชีวันลาหยุดราชการและมาสายของ'+school;
  const sub=annual?`ระหว่างวันที่ ๑ เดือน ตุลาคม พ.ศ. ${digits(q.year-1)} ถึงวันที่ ๓๐ เดือน กันยายน พ.ศ. ${digits(q.year)}`:
    'ประจำเดือน '+digits(label(q.month));
  const header=`<tr><th rowspan="2">ที่</th><th rowspan="2">ชื่อ</th><th rowspan="2">นามสกุล</th>
    ${columns.length?`<th colspan="${columns.length}">ประเภทลา (วัน/ครั้ง)</th>`:''}<th rowspan="2">รวมวันลา<br>(วัน/ครั้ง)</th></tr>
    ${columns.length?`<tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr>`:''}`;
  const pages=chunk(users,16).map((part,i)=>{
    const body=part.map((u,j)=>{
      const [first,...last]=name(u.person).split(/\s+/);
      return `<tr><td>${i*16+j+1}</td><td class="rpt-name">${e(first)}</td><td class="rpt-name">${e(last.join(' ')||'–')}</td>
        ${columns.map(c=>`<td>${amount(u.numbers.get(c))}</td>`).join('')}<td>${amount(u)}</td></tr>`;
    }).join('');
    return sheet(q.type,'paper-landscape',title,[sub],table('leave-table',header,body));
  });
  if(annual)pages.push(annualSummary(perMonth,columns,q.year));
  return pages;
}

function rangeLeave(d,{users,columns,perMonth}){
  if(!users.length)return [];
  const title='รายงานสรุปวันลาของ'+institution(d);
  const sub=`ตั้งแต่วันที่ ${digits(label(d.from))} ถึงวันที่ ${digits(label(d.to))}`;
  let types=columns.filter(t=>leaveTypes.includes(t));
  if(!types.length)types=leaveTypes;
  const keys=[...perMonth.keys()];
  const groups=chunk(keys.slice(0,-Math.max(1,Math.floor((13-types.length-1)/types.length))),Math.max(1,Math.floor(13/types.length)));
  groups.push(keys.slice(groups.flat().length));
  const short=types.map(t=>`<th>${shortType[leaveTypes.indexOf(t)]}</th>`).join('');
  const pages=[];
  groups.forEach((months,i)=>{
    const final=i===groups.length-1;
    const header=`<tr><th rowspan="2">ที่</th><th rowspan="2">ชื่อ–สกุล</th>
      ${months.map(m=>`<th colspan="${types.length}">${label(m).replace('พ.ศ. ','')}</th>`).join('')}
      ${final?`<th colspan="${types.length+1}">รวมวันลา</th>`:''}</tr>
      <tr>${short.repeat(months.length)}${final?short+'<th>รวมทั้งหมด</th>':''}</tr>`;
    chunk(users,15).forEach((part,k)=>{
      const body=part.map((u,j)=>{
        const detail=months.flatMap(m=>types.map(t=>[...(u.dates.get(t)||[])].filter(date=>date.startsWith(m)).length));
        const totals=final?[...types.map(t=>u.numbers.get(t)?.days),u.days]:[];
        return `<tr><td>${k*15+j+1}</td><td class="rpt-name">${e(name(u.person))}</td>
          ${detail.map(n=>`<td>${dash(n)}</td>`).join('')}${totals.map(n=>`<td><b>${dash(n)}</b></td>`).join('')}</tr>`;
      }).join('');
      pages.push(sheet('range','paper-landscape',title,[sub,'ตัวเลขในตารางแสดงจำนวนวันลา'],table('range-table',header,body)));
    });
  });
  const header='<tr><th>ที่</th><th>ประเภทการลา</th><th>จำนวนผู้ลา (คน)</th><th>รวมวันลา (วัน)</th><th>รวมการลา (ครั้ง)</th></tr>';
  const body=types.map((type,i)=>{
    const stats=users.map(u=>u.numbers.get(type)).filter(Boolean);
    return `<tr><td>${i+1}</td><td class="rpt-name">${type}</td><td>${stats.length}</td>
      <td>${sum(stats.map(x=>x.days))}</td><td>${sum(stats.map(x=>x.times))}</td></tr>`;
  }).join('');
  pages.push(sheet('range','paper-landscape','สรุปจำนวนผู้ลาแยกตามประเภท',[sub],table('range-totals',header,body),
    `<p class="unique">มีผู้ลาอย่างน้อย 1 ประเภท รวม <strong>${users.filter(x=>x.days>0).length}</strong> คน</p>`));
  return pages;
}

export function reportPages(d,q,rows,scope=''){
  if(q.type==='daily')return daily(d,rows,scope);
  const stats=leaveStats(d,rows);
  return q.type==='range'?rangeLeave(d,stats):regularLeave(d,q,stats);
}
export function reportView(d,s,selected) {
  const q=s.report||defaults(d.today);
  const scope=s.q||s.filter?'เฉพาะรายการที่กรองจากภาพรวม':'';
  const pages=s.ready?reportPages(d,q,selected??ledger(d,q.type==='daily'),scope):[];
  const printable=pages.length>0;
  const message=s.ready?'ไม่พบข้อมูลบุคลากรในช่วงวันที่เลือก':'เลือกเงื่อนไขแล้วกด “แสดงรายงาน”';
  return `<section class="reports" aria-label="รายงานการลงเวลาและวันลา">
    ${controls(q,d.today)}
    <section class="panel report-preview" aria-labelledby="previewTitle">
      <div class="head sheet-tools">
        <div class="line">
          <h2 id="previewTitle">ตัวอย่างรายงาน</h2>
          <span class="badge report-size">A4 ${q.type==='daily'?'แนวตั้ง':'แนวนอน'}</span>
          ${printable?`<span class="muted" role="status"><span id="pageCount">${pages.length}</span> หน้า${scope?' · '+scope:''}</span>`:''}
        </div>
        <div class="buttons">
          ${printable?`<button type="button" class="button" data-act="zoom" aria-pressed="false" aria-controls="reportWrapper">${icon('search')}<span>ขนาดจริง</span></button>
          <button type="button" data-act="csv" class="button">${icon('install')} CSV</button>`:''}
          <button class="button quiet btn-print" type="button" data-act="print" ${printable?'':'disabled'}>${icon('print')} พิมพ์ / PDF</button>
        </div>
      </div>
      <div id="reportWrapper"${printable?' tabindex="0" role="region" aria-label="หน้ากระดาษรายงาน"':''}>${pages.join('')||`<div class="empty" role="status">${icon('file')}<p>${message}</p></div>`}</div>
    </section>
  </section>`;
}

// Measure after the actual Thai fonts load. Do not let long names push the signature off the last sheet.
function paginate(wrapper) {
  for(let page of wrapper.querySelectorAll('.paper')){
    const over=()=>page.scrollHeight>page.clientHeight+1;
    if(over())page.classList.add('compact');
    if(over())page.classList.add('tight');
    while(over()){
      const rows=page.querySelector('tbody');
      if(rows.children.length<2)break;
      const frame=page.parentElement;
      const continuation=frame.cloneNode(true);
      const next=continuation.querySelector('.paper');
      const tail=next.querySelector('tbody');
      tail.replaceChildren();
      page.querySelector('.footer-area')?.remove();
      do {tail.prepend(rows.lastElementChild);}while(over()&&rows.children.length>1);
      frame.after(continuation);
      page=next;
    }
  }
  const counts=new Map();
  for(const sheet of wrapper.querySelectorAll('.paper')){
    const group=sheet.dataset.section;
    if(!counts.has(group))counts.set(group,[]);
    counts.get(group).push(sheet);
  }
  for(const group of counts.values())group.forEach((sheet,i)=>{
    sheet.querySelector('.page-num').textContent=(i+1)+'/'+group.length;
  });
  wrapper.closest('.reports').querySelector('#pageCount').textContent=wrapper.children.length;
}
function scaleSheets(wrapper){
  const paper=wrapper.querySelector('.paper');
  if(!paper||!paper.offsetWidth)return;
  const scale=wrapper.classList.contains('actual')?1:Math.min(1,(wrapper.clientWidth-2)/paper.offsetWidth);
  wrapper.style.setProperty('--paper-scale',scale);
  wrapper.style.setProperty('--display-width',paper.offsetWidth*scale+'px');
  wrapper.style.setProperty('--display-height',paper.offsetHeight*scale+'px');
}
export function toggleScale(button){
  const wrapper=document.querySelector('#reportWrapper');
  const actual=wrapper.classList.toggle('actual');
  button.querySelector('span').textContent=actual?'พอดีหน้าจอ':'ขนาดจริง';
  button.setAttribute('aria-pressed',String(actual));
  scaleSheets(wrapper);
}
let observer,printReady;
export function preview(root){
  observer?.disconnect();
  const wrapper=root.querySelector?.('#reportWrapper');
  if(!wrapper?.querySelector('.paper'))return;
  const button=root.querySelector('.btn-print');
  button.disabled=true;
  scaleSheets(wrapper);
  if(typeof ResizeObserver!=='undefined'){
    observer=new ResizeObserver(()=>scaleSheets(wrapper));
    observer.observe(wrapper);
  }
  printReady=(async()=>{
    if(document.fonts){
      await Promise.allSettled(['16pt ReportThai','bold 18pt ReportThai'].map(spec=>document.fonts.load(spec)));
      await document.fonts.ready;
    }
    if(!wrapper.isConnected)return;
    paginate(wrapper);
    scaleSheets(wrapper);
    button.disabled=false;
  })();
}
export async function printReport(){
  const wrapper=document.querySelector('#reportWrapper');
  if(!wrapper)return window.print();
  await printReady;
  if(wrapper.isConnected&&wrapper.querySelector('.paper'))window.print();
}

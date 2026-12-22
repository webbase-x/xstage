// The form and API keep Gregorian ISO dates. All controls use Thai Buddhist years.
import {today,shift,monthBounds,escape as e} from './logic.js';
import {icon} from './icons.js';

export const months=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
export const weekdays=['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
const pad=n=>String(n).padStart(2,'0');
export function label(iso) {
  if(!iso)return 'เลือกวันที่';
  const [y,m,d]=iso.split('-').map(Number);
  return (d?d+' ':'')+months[m-1]+' พ.ศ. '+(y+543);
}
export function monthGrid(ym) {
  const [first,last]=monthBounds(ym);
  const start=new Date(first+'T00:00:00Z').getUTCDay();
  const count=Number(last.slice(8));
  return Array.from({length:Math.ceil((start+count)/7)*7},(_,i)=>
    i<start||i>=start+count?null:ym+'-'+pad(i-start+1));
}
export function stepMonth(iso,n) {
  const [y,m,d]=iso.split('-').map(Number);
  const offset=y*12+m-1+n;
  const ym=Math.floor(offset/12)+'-'+pad(offset%12+1);
  return d?ym+'-'+pad(Math.min(d,Number(monthBounds(ym)[1].slice(8)))):ym;
}
const years=()=>[1900,Number(today().slice(0,4))+50];
function keyNav(date,key,monthOnly){
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:monthOnly?3:7,ArrowUp:monthOnly?-3:-7};
  if(key in delta)return monthOnly?stepMonth(date,delta[key]):shift(date,delta[key]);
  if(key==='PageUp'||key==='PageDown')return stepMonth(date,(key==='PageUp'?-1:1)*(monthOnly?12:1));
  if(key==='Home'||key==='End'){
    if(monthOnly)return date.slice(0,4)+(key==='Home'?'-01':'-12');
    return shift(date,(key==='Home'?0:6)-new Date(date+'T00:00:00Z').getUTCDay());
  }
}
const option=(v,text,selected)=>`<option value="${v}" ${selected?'selected':''}>${text}</option>`;
export function gridMarkup(focus,selected,now,monthOnly) {
  const [y,m]=focus.split('-').map(Number);
  const ym=focus.slice(0,7), [min,max]=years();
  const lo=Math.min(min,y),hi=Math.max(max,y);
  const choices=Array.from({length:hi-lo+1},(_,k)=>option(lo+k,'พ.ศ. '+(lo+k+543),y===lo+k)).join('');
  const step=monthOnly?'ปี':'เดือน';
  const toolbar=`<div class="be-toolbar">
    <button type="button" aria-label="${step}ก่อนหน้า" data-step="-1">${icon('back')}</button>
    ${monthOnly?'':`<select aria-label="เดือน" data-month>${months.map((t,i)=>option(i+1,t,m===i+1)).join('')}</select>`}
    <select aria-label="ปี พ.ศ." data-year>${choices}</select>
    <button type="button" aria-label="${step}ถัดไป" data-step="1">${icon('next')}</button>
  </div>`;
  const days=monthOnly?months.map((_,i)=>y+'-'+pad(i+1)):monthGrid(ym);
  const header=monthOnly?'':`<div class="be-week">${weekdays.map((day,i)=>`<span aria-label="${day}">${['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'][i]}</span>`).join('')}</div>`;
  const cells=days.map((v,i)=>{
    if(!v)return '<span></span>';
    const current=(monthOnly?now.slice(0,7):now)===v;
    const full=monthOnly?label(v):'วัน'+weekdays[i%7]+'ที่ '+label(v);
    return `<button type="button" data-pick="${v}" aria-label="${full}" tabindex="${v===focus?0:-1}" aria-pressed="${v===selected}" ${current?'aria-current="date"':''}>${monthOnly?months[i]:Number(v.slice(8))}</button>`;
  }).join('');
  return toolbar+header+`<div class="be-cells ${monthOnly?'be-months':''}">${cells}</div>`;
}

function choose(input,button,caption) {
  const monthOnly=input.dataset.calendar==='month';
  let focus=input.value||(monthOnly?today().slice(0,7):today());
  const dialog=document.createElement('dialog');
  dialog.className='be-dialog';
  dialog.setAttribute('aria-label',caption);
  document.body.append(dialog);
  dialog.innerHTML=`<div class="head"><h2>${e(caption)}</h2><button type="button" class="button circle" aria-label="ปิดปฏิทิน" data-dismiss>${icon('close')}</button></div>
    <div class="be-grid"></div><div class="be-bottom">
    <button type="button" class="link" data-now>${monthOnly?'เดือนนี้':'วันนี้'}</button>
    ${input.dataset.optional==='true'?'<button type="button" class="link" data-clear>ล้างวันที่</button>':''}
    <button type="button" class="button" data-dismiss>ยกเลิก</button></div>`;
  const grid=dialog.querySelector('.be-grid');
  function draw(date,control='[tabindex="0"]'){
    const year=Number(date.slice(0,4)),[min,max]=years();
    if(year<min||year>max)return;
    focus=date;
    grid.innerHTML=gridMarkup(focus,input.value,today(),monthOnly);
    if(dialog.open)grid.querySelector(control)?.focus({preventScroll:true});
  }
  function pick(value){
    input.value=value;
    button.querySelector('span').textContent=label(value);
    dialog.close();
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  dialog.onclose=()=>{dialog.remove();if(button.isConnected)button.focus({preventScroll:true});};
  dialog.onclick=ev=>{
    const b=ev.target.closest('button');
    if(!b)return;
    const a=b.dataset;
    if(a.pick)return pick(a.pick);
    if('now' in a)return pick(monthOnly?today().slice(0,7):today());
    if('clear' in a)return pick('');
    if('dismiss' in a)return dialog.close();
    if(a.step)draw(stepMonth(focus,Number(a.step)*(monthOnly?12:1)),`[data-step="${a.step}"]`);
  };
  grid.onchange=ev=>{
    const [y,m]=focus.split('-').map(Number);
    const changeYear=ev.target.hasAttribute('data-year');
    const next=Number(ev.target.value);
    draw(stepMonth(focus,changeYear?(next-y)*12:next-m),changeYear?'[data-year]':'[data-month]');
  };
  grid.onkeydown=ev=>{
    if(!ev.target.hasAttribute('data-pick'))return;
    const date=keyNav(focus,ev.key,monthOnly);
    if(date){ev.preventDefault();draw(date);}
  };
  draw(focus);
  dialog.showModal();
  grid.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
}

// All day and month fields, including modal editors, share this one picker.
export function mountCalendars(container) {
  for(const input of container.querySelectorAll?.('input[type="date"],input[type="month"]')||[]){
    const caption=input.getAttribute('aria-label')||input.labels?.[0]?.textContent?.trim()||'เลือกวันที่';
    const explicit=input.labels?.[0];
    const button=document.createElement('button');
    button.type='button';
    button.className='be-field '+input.className;
    button.id=input.id+'-picker';
    button.setAttribute('aria-haspopup','dialog');
    button.innerHTML=`<span>${e(label(input.value))}</span>${icon('calendar')}`;
    if(explicit?.htmlFor===input.id)explicit.htmlFor=button.id;
    button.setAttribute('aria-label',caption+' '+label(input.value));
    button.disabled=input.disabled||input.readOnly;
    input.dataset.calendar=input.type;
    input.dataset.optional=String(!input.required&&input.id==='f-end');
    input.type='hidden';
    input.after(button);
    input.addEventListener('change',()=>button.setAttribute('aria-label',caption+' '+label(input.value)));
    button.onclick=()=>choose(input,button,caption);
  }
}

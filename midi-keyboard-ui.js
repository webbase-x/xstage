/* X-Stage Karaoke Online — PC-style MIDI keyboard.
 * Based on the controls and MIDI key geometry of
 * windows-pc/source/karaoke/midi_keyboard.py + keyboard_controls.py.
 * Keeps the search keyboard and lyric transport independent. No MIDI uploads.
 */
(function(scope){
'use strict';
const $=id=>document.getElementById(id);
const panel=$('midi-keyboard-panel'),trigger=$('midi-keyboard-toggle');
// The manual MIDI piano trigger now lives in the upper menu.
if(!panel||!trigger)return;
const close=$('midi-keyboard-close'),range=$('midi-keyboard-range');
const channel=$('midi-keyboard-channel'),instrument=$('midi-instrument');
const keys=$('midi-piano-keys'),scroll=$('midi-piano-scroll');
const notes=$('midi-keyboard-notes'),info=$('midi-piano-info');
const black=new Set([1,3,6,8,10]),names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const pianoLetters='awsedftgyhujkolp'; // Same C4–D#5 hotkeys as X-Stage PC.
const noteName=n=>names[n%12]+Math.floor(n/12-1);
let source=null,parsed=null,parsedHint=null,getTime=()=>0,getPlaying=()=>false,preview=()=>false;
let events=[],position=0,lastTime=-1,active=new Map(),rendered=new Map();
let highlighted=new Set(),lastNoteLabel=null;
let start=36,raf=0,previousFrame=0,heldPointers=new Map(),heldKeyboard=new Map();
let resizeObserver=null,manualOpen=false,layoutFrame=0,lastLayout='',lastDrawWidth=0;
const tvMode=()=>!!document.body?.classList?.contains('xstage-native-tv');
const compact=scope.matchMedia?.('(max-width: 820px), (max-height: 540px) and (pointer: coarse), (pointer: coarse) and (hover: none)');
const manualOnly=()=>true; // All karaoke displays start with the optional MIDI piano closed.
compact?.addEventListener?.('change',()=>{
  if(manualOnly()&&!manualOpen&&!panel.hidden)toggle(false);
});
for(let ch=1;ch<=16;ch++){
  const option=document.createElement('option');
  option.value=String(ch-1);option.textContent='ช่อง '+ch;
  channel.append(option);
}
function release(note){
  try{preview(note,false);}catch(error){scope.console?.warn?.('MIDI preview note off:',error);}
  rendered.get(note)?.classList.remove('preview');
}
function releaseAll(){
  for(const value of heldPointers.values())release(value);
  for(const value of heldKeyboard.values())release(value);
  heldPointers.clear();heldKeyboard.clear();
}
function fitTvPiano(stage,logo,rightPanels,transport){
  const w=stage.width,h=stage.height,gap=Math.max(6,Math.min(14,w*.012));
  const reserve=Math.max(72,Math.min(210,h*.31));
  const bottom=Math.min(h-gap,transport?transport.top-stage.top-gap:h-gap)-reserve;
  if(!(w>0&&h>0&&bottom>gap))return null;
  const obstacles=[logo,...rightPanels].filter(Boolean);
  const left=Math.max(gap,logo?logo.right-stage.left+gap:gap);
  const right=Math.min(w-gap,...rightPanels.map(r=>r.left-stage.left-gap));
  const below=Math.max(gap,...obstacles.map(r=>r.bottom-stage.top+gap));
  const candidate=(l,r,y)=>{
    const available=r-l,height=Math.floor(Math.min(188,h*.30,bottom-y));
    if(available<120||height<56)return null;
    const width=Math.floor(available);
    return {left:Math.round(l+(available-width)/2),top:Math.ceil(y),width,height};
  };
  const center=candidate(left,right,gap),lower=candidate(gap,w-gap,below);
  if(center&&center.width>=Math.min(440,w*.43)&&center.height>=100)return center;
  if(lower&&lower.height>=96)return lower;
  return center||lower;
}
// Reserve the visible TV wordmark and meters, not the oversized brand wrapper.
function visibleTvHeroRect(stage,rect){
  const hero=rect(stage.querySelector('.stage-hero'));
  if(!hero)return null;
  const wordmark=rect(stage.querySelector('.tv-stage-wordmark'));
  if(!wordmark)return hero;
  const textBounds=['.tv-stage-wordmark strong','.tv-stage-wordmark b']
    .map(selector=>rect(stage.querySelector(selector))).filter(Boolean);
  if(!textBounds.length)return hero;
  const bounds=[...textBounds,...['#stage-viz-left','#stage-viz-right','#stage-viz-wave']
    .map(selector=>rect(stage.querySelector(selector))).filter(Boolean)];
  const left=Math.min(...bounds.map(r=>r.left)),right=Math.max(...bounds.map(r=>r.right));
  const top=Math.min(...bounds.map(r=>r.top)),bottom=Math.max(...bounds.map(r=>r.bottom));
  return {left,right,top,bottom,width:right-left,height:bottom-top};
}
function layoutTvPiano(){
  if(!tvMode()||panel.hidden)return false;
  const stage=panel.closest?.('.stage');
  if(!stage)return false;
  const rect=el=>{
    if(!el||el.hidden)return null;
    const style=scope.getComputedStyle?.(el);
    if(style&&(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0))return null;
    const r=el.getBoundingClientRect?.();
    return r&&r.width>0&&r.height>0?r:null;
  };
  const stageRect=rect(stage);
  if(!stageRect)return false;
  const layout=fitTvPiano(stageRect,visibleTvHeroRect(stage,rect),
    [rect(stage.querySelector('.stage-metrics')),rect(stage.querySelector('#remote-pair-panel'))].filter(Boolean),
    rect(stage.querySelector('.transport-panel')));
  const signature=JSON.stringify(layout);
  if(signature===lastLayout)return false;
  lastLayout=signature;
  panel.classList.toggle('midi-tv-no-space',!layout);
  if(layout)for(const [key,value] of Object.entries(layout))panel.style.setProperty('--midi-tv-'+key,value+'px');
  scope.XStageRefreshLyricsLayout?.();
  return true;
}
function scheduleTvLayout(){
  if(!tvMode()||panel.hidden||layoutFrame)return;
  layoutFrame=requestAnimationFrame(()=>{
    layoutFrame=0;
    const changed=layoutTvPiano();
    if(changed||scroll.clientWidth!==lastDrawWidth)redraw();
  });
}
function toggle(open,{focus=false}={}){
  if(!source&&open)return;
  panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open));
  scope.XStageRefreshLyricsLayout?.();
  if(open){
    lastLayout='';layoutTvPiano();ensureEvents();redraw();
    if(focus)panel.focus({preventScroll:true});
    updateNotes();if(!raf)frame();
  }else{
    if(raf){cancelAnimationFrame(raf);raf=0;}
    if(layoutFrame){cancelAnimationFrame(layoutFrame);layoutFrame=0;}
    lastLayout='';lastDrawWidth=0;
    releaseAll();events=[];parsed=null;position=0;lastTime=-1;active.clear();rendered.clear();highlighted.clear();lastNoteLabel=null;keys.replaceChildren();
  }
}
function ensureEvents(){
  if(parsed||!source)return;
  try{
    parsed=parsedHint||scope.XStageBrowserMidi?.parseMidi?.(source)||null;
    if(!parsed)throw Error('ไม่พบตัวอ่าน MIDI');
    events=parsed.notes.flatMap(note=>[
      {time:note.start,key:note.channel*128+note.key,delta:1},
      {time:note.end,key:note.channel*128+note.key,delta:-1}
    ]).sort((a,b)=>a.time-b.time||a.delta-b.delta);
    position=0;lastTime=-1;active.clear();
    info.textContent='แสดงโน้ตที่กำลังเล่น · เลือกเครื่องดนตรีได้โดยไม่เริ่มเพลงใหม่ · แตะคีย์เพื่อทดลองเสียง SoundFont';
  }catch(error){
    info.textContent='อ่านโน้ต MIDI ไม่สำเร็จ: '+error.message;
    parsed={notes:[]};events=[];
  }
}
function count(){
  const mode=range.value;
  return mode==='128'?128:mode==='61'?61:scroll.clientWidth>=1200?128:61;
}
function drawKeys(){
  rendered.clear();highlighted.clear();lastNoteLabel=null;keys.replaceChildren();
  const total=count(),first=total===128?0:start;
  const whiteCount=Array.from({length:total},(_,i)=>first+i)
    .filter(note=>!black.has(note%12)).length;
  lastDrawWidth=scroll.clientWidth;
  const fitCell=scroll.clientWidth/whiteCount;
  const cell=tvMode()?Math.max(total===128?6:9,fitCell):
    Math.max(total===128?13:24,Math.min(37,fitCell));
  const width=whiteCount*cell;
  keys.style.width=width+'px';keys.style.height=tvMode()?'100%':'128px';
  const fragment=document.createDocumentFragment();
  let whites=0;
  const create=(n,left,isBlack)=>{
    const button=document.createElement('button');
    button.type='button';button.dataset.note=String(n);
    button.className='midi-piano-key '+(isBlack?'is-black':'is-white');
    button.style.left=left+'px';
    button.style.width=(isBlack?cell*.59:cell)+'px';
    button.setAttribute('aria-label',noteName(n)+' ทดลองเสียง MIDI');
    button.title=noteName(n);
    if(!isBlack&&n%12===0){
      const name=document.createElement('span');
      name.textContent=noteName(n);button.append(name);
    }
    rendered.set(n,button);
    fragment.append(button);
  };
  for(let n=first;n<first+total;n++){
    if(black.has(n%12))continue;
    create(n,whites*cell,false);whites++;
  }
  let whiteBefore=0;
  for(let n=first;n<first+total;n++){
    if(!black.has(n%12)){whiteBefore++;continue;}
    create(n,whiteBefore*cell-cell*.295,true);
  }
  keys.append(fragment);
  $('midi-keyboard-oct-down').disabled=total===128||start<=0;
  $('midi-keyboard-oct-up').disabled=total===128||start>=60;
  if(total===128)scroll.scrollLeft=0;
  else{
    const desired=(60-first)/12*7*cell;
    scroll.scrollLeft=Math.max(0,Math.min(width-scroll.clientWidth,desired));
  }
  updateNotes();
}
function redraw(){if(!panel.hidden)drawKeys();}
function advance(now){
  if(!Number.isFinite(now))return;
  if(now<lastTime-.1){position=0;active.clear();}
  while(position<events.length&&events[position].time<=now+.015){
    const event=events[position++];
    const number=(active.get(event.key)||0)+event.delta;
    if(number<=0)active.delete(event.key);else active.set(event.key,number);
  }
  lastTime=now;
}
// Change only the keys whose visible state actually changed. Avoid up to
// 128 DOM writes on each frame while the native audio thread is playing.
function updatePitchHighlights(rendered,previous,visible){
  for(const pitch of previous)if(!visible.has(pitch))rendered.get(pitch)?.classList.remove('sounding');
  for(const pitch of visible)if(!previous.has(pitch))rendered.get(pitch)?.classList.add('sounding');
  return visible;
}
function updateNotes(){
  const ch=channel.value;
  const visible=new Set();
  if(getPlaying()){
    advance(Number(getTime()));
    for(const [key,number] of active){
      if(number>0&&(ch==='all'||Math.floor(key/128)===Number(ch)))
        visible.add(key%128);
    }
  }
  const changed=visible.size!==highlighted.size||[...visible].some(pitch=>!highlighted.has(pitch));
  highlighted=updatePitchHighlights(rendered,highlighted,visible);
  if(changed||lastNoteLabel===null){
    const displayed=[...visible].sort((a,b)=>a-b);
    const label=displayed.length?displayed.slice(0,6).map(noteName).join(' ') +(displayed.length>6?' +'+(displayed.length-6):''):'—';
    if(label!==lastNoteLabel){notes.textContent=label;lastNoteLabel=label;}
  }
}
function frame(){
  if(panel.hidden){raf=0;return;}
  if(panel.classList.contains('midi-tv-no-space')){raf=requestAnimationFrame(frame);return;}
  const now=performance.now();
  // TV piano is a monitor, not the note scheduler. Limit its repaint rate
  // to 10 fps without changing the audible MIDI timeline or preview notes.
  if(now-previousFrame>=(tvMode()?100:50)){previousFrame=now;updateNotes();}
  raf=requestAnimationFrame(frame);
}
function down(note,owner,sourceMap){
  if(!Number.isInteger(note)||note<0||note>127||sourceMap.has(owner))return;
  sourceMap.set(owner,note);
  let played=false;
  try{played=!!preview(note,true);}catch(error){
    info.textContent='ทดลองเสียงไม่ได้: '+error.message;
  }
  rendered.get(note)?.classList.add('preview');
  if(!played)info.textContent='คีย์บอร์ดแสดงโน้ตได้แล้ว · ทดลองเสียงแยกใช้ SpessaSynth และ SoundFont ที่พร้อมเล่น';
}
function up(owner,sourceMap){
  const note=sourceMap.get(owner);
  if(note===undefined)return;
  sourceMap.delete(owner);
  release(note);
}
trigger.addEventListener('click',()=>{
  const open=panel.hidden;
  manualOpen=open;
  toggle(open,{focus:open});
});
close.addEventListener('click',()=>{
  manualOpen=false;toggle(false);trigger.focus({preventScroll:true});
});
range.addEventListener('change',redraw);
channel.addEventListener('change',updateNotes);
$('midi-keyboard-oct-down').addEventListener('click',()=>{
  start=Math.max(0,start-12);redraw();
});
$('midi-keyboard-oct-up').addEventListener('click',()=>{
  start=Math.min(60,start+12);redraw();
});
keys.addEventListener('pointerdown',event=>{
  const target=event.target.closest?.('[data-note]');
  if(!target||event.button>0)return;
  const note=Number(target.dataset.note);
  down(note,event.pointerId,heldPointers);
  try{target.setPointerCapture?.(event.pointerId);}catch{}
});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  keys.addEventListener(type,event=>up(event.pointerId,heldPointers));
}
scope.addEventListener('pointerup',event=>up(event.pointerId,heldPointers));
scope.addEventListener('pointercancel',event=>up(event.pointerId,heldPointers));
const canType=target=>target&&/INPUT|SELECT|TEXTAREA/.test(target.tagName||'');
panel.addEventListener('keydown',event=>{
  if(event.key==='Escape'){manualOpen=false;toggle(false);trigger.focus();return;}
  if(canType(event.target)||event.altKey||event.ctrlKey||event.metaKey)return;
  const offset=pianoLetters.indexOf(String(event.key).toLowerCase());
  if(offset<0)return;
  event.preventDefault();
  if(!event.repeat)down(60+offset,event.code||event.key,heldKeyboard);
});
panel.addEventListener('keyup',event=>{
  const offset=pianoLetters.indexOf(String(event.key).toLowerCase());
  if(offset>=0)up(event.code||event.key,heldKeyboard);
});
panel.addEventListener('focusout',event=>{
  if(!panel.contains(event.relatedTarget))releaseAll();
});
scope.addEventListener('blur',releaseAll);
if(typeof ResizeObserver==='function'){
  resizeObserver=new ResizeObserver(()=>{
    if(tvMode()){scheduleTvLayout();return;}
    if(!panel.hidden&&lastDrawWidth!==scroll.clientWidth)redraw();
    scope.XStageRefreshLyricsLayout?.();
  });
  resizeObserver.observe(scroll);
  resizeObserver.observe(panel);
  const stage=panel.closest?.('.stage');
  if(stage){resizeObserver.observe(stage);for(const selector of ['.stage-hero','.tv-stage-wordmark strong','.tv-stage-wordmark b','#stage-viz-left','#stage-viz-right','#stage-viz-wave','.stage-metrics','#remote-pair-panel','.transport-panel']){const el=stage.querySelector(selector);if(el)resizeObserver.observe(el);}}
}
scope.addEventListener('resize',scheduleTvLayout);
scope.addEventListener('orientationchange',scheduleTvLayout);
if(typeof MutationObserver==='function'){const qr=$('remote-pair-panel');if(qr)new MutationObserver(scheduleTvLayout).observe(qr,{attributes:true,attributeFilter:['hidden','class','style']});}
function setSong({bytes=null,parsedMidi=null,getCurrentTime=null,isPlaying=null,previewNote=null}={}){
  releaseAll();parsed=null;parsedHint=bytes?parsedMidi:null;source=bytes;events=[];position=0;lastTime=-1;
  active.clear();
  getTime=typeof getCurrentTime==='function'?getCurrentTime:()=>0;
  getPlaying=typeof isPlaying==='function'?isPlaying:()=>false;
  preview=typeof previewNote==='function'?previewNote:()=>false;
  if(!bytes){
    toggle(false);
    trigger.hidden=true;
    return;
  }
  trigger.hidden=false;
  // Start closed on every launch. Explicit Owner/local choice persists
  // across MIDI tracks, even while the previous track is being released.
  toggle(manualOpen);
}
function setVisible(open){
  if(typeof open!=='boolean')return false;
  manualOpen=open;toggle(open&&!!source);return true;
}
scope.XStageMIDIPiano={setSong,setVisible,isEnabled:()=>manualOpen,close:()=>setVisible(false)};
})(typeof window!=='undefined'?window:globalThis);

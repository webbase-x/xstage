import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ui=read('midi-keyboard-ui.js'),html=read('karaoke.html'),
  app=read('app.js'),engine=read('midi-pro-engine.js'),pc=read('windows-pc/source/karaoke/keyboard_controls.py');
assert.ok(html.includes('id="midi-keyboard-panel"'),'The PC-style piano panel must exist');
assert.ok(html.includes('midi-piano-title">🎹 MIDI KEYBOARD</strong>')&&
  !html.includes('แบบ X-Stage Karaoke PC ·'),'The redundant keyboard subtitle is removed');
assert.ok(html.includes('id="midi-keyboard-toggle"')&&html.includes('aria-controls="midi-keyboard-panel"'),
  'The single menu must expose an accessible MIDI piano');
assert.ok(!html.includes('id="midi-keyboard-control"')&&!html.includes('id="midi-instrument-control"'),
  'No redundant instrument or MIDI keyboard button on the stage');
assert.ok(ui.includes('trigger.hidden=false')&&ui.includes('trigger.hidden=true'),
  'The piano is offered in the menu only when a MIDI song is loaded');
assert.ok(html.includes('midi-keyboard-ui.js?v='),'Piano module must be cache-busted');
const pcPrograms=[...pc.matchAll(/\('([^']+)',(\d+)\)/g)]
  .filter(m=>Number(m[2])<=127).map(m=>({name:m[1],program:Number(m[2])}));
assert.equal(pcPrograms.length,18,'Source PC keyboard exposes 18 instrument choices');
for(const {name,program} of pcPrograms)
  assert.ok(html.includes('<option value="'+program+'">'+name+'</option>'),
    'Online piano must preserve the PC GM instrument '+name);
assert.ok(app.includes('XStageMIDIPiano?.setSong({')&&
  app.includes('state.liveMidiPlayback?.previewNote?.('),
  'MIDI player must connect keyboard position and preview to the active synth');
assert.ok(engine.includes('const previewChannel=')&&
  engine.includes('previewNote')&&engine.includes('usedChannels'),
  'Audition notes must use a spare channel, not the song channel');

class Classes{
  constructor(){this.values=new Set();}
  add(value){this.values.add(value);}remove(value){this.values.delete(value);}
  toggle(value,on){if(on)this.values.add(value);else this.values.delete(value);}
  contains(value){return this.values.has(value);}
}
class El{
  constructor(id=''){
    this.id=id;this.children=[];this.listeners=new Map();this.attributes={};
    this.style={};this.dataset={};this.classList=new Classes();
    this.value='';this.textContent='';this.hidden=false;this.clientWidth=850;
    this.scrollLeft=0;this.selectedOptions=[{textContent:'ตามเพลง MIDI'}];
    this.tagName='DIV';this.disabled=false;this.className='';
  }
  append(...xs){this.children.push(...xs);}
  replaceChildren(...xs){this.children=xs;}
  addEventListener(key,fn){this.listeners.set(key,fn);}
  setAttribute(key,value){this.attributes[key]=value;}
  focus(){}
  contains(target){return target===this;}
  closest(){return this;}
  setPointerCapture(){}
  emit(type,event={}){this.listeners.get(type)?.(event);}
}
const ids=['midi-keyboard-panel','midi-keyboard-toggle','midi-keyboard-close',
  'midi-keyboard-range','midi-keyboard-channel','midi-instrument','midi-piano-keys',
  'midi-piano-scroll','midi-keyboard-notes','midi-piano-info',
  'midi-keyboard-oct-down','midi-keyboard-oct-up'];
const elements=Object.fromEntries(ids.map(id=>[id,new El(id)]));
elements['midi-keyboard-panel'].hidden=true;
elements['midi-keyboard-toggle'].hidden=true;
elements['midi-keyboard-range'].value='61';
elements['midi-keyboard-channel'].value='all';
const document={
  getElementById:id=>elements[id]||null,
  createDocumentFragment:()=>new El('fragment'),
  createElement:tag=>{const el=new El(tag);el.tagName=tag.toUpperCase();return el;}
};
const preview=[];
const compact={matches:false,addEventListener(type,fn){this.change=fn;}};
const browser={addEventListener(){},matchMedia:()=>compact,console:{warn(){}},
  XStageBrowserMidi:{parseMidi:()=>({notes:[
    {start:1,end:2,channel:0,key:60},
    {start:1.2,end:1.8,channel:1,key:64}
  ]})}};
let raf=0,clock=200;
vm.runInNewContext(ui,{
  window:browser,document,Uint8Array,ResizeObserver:undefined,
  performance:{now:()=>clock},
  requestAnimationFrame:()=>++raf,cancelAnimationFrame:()=>{}
},{filename:'midi-keyboard-ui.js'});
browser.XStageMIDIPiano.setSong({
  bytes:Uint8Array.of(1,2,3),
  getCurrentTime:()=>1.5,isPlaying:()=>true,
  previewNote:(note,on)=>{preview.push([note,on]);return true;}
});
assert.equal(elements['midi-keyboard-panel'].hidden,true,'Piano defaults to closed even for MIDI songs');
assert.equal(browser.XStageMIDIPiano.setVisible(true),true,'Owner can explicitly open piano');
assert.equal(elements['midi-keyboard-panel'].hidden,false);
assert.equal(elements['midi-keyboard-toggle'].hidden,false,'MIDI button appears inside the top menu for MIDI tracks');
elements['midi-keyboard-toggle'].emit('click');
assert.equal(elements['midi-keyboard-panel'].hidden,true,'The menu action collapses the piano');
elements['midi-keyboard-toggle'].emit('click');
assert.equal(elements['midi-keyboard-panel'].hidden,false,'The menu action restores the piano');
assert.equal(elements['midi-keyboard-toggle'].attributes['aria-expanded'],'true');
compact.matches=true;compact.change();
assert.equal(elements['midi-keyboard-panel'].hidden,false,'Explicitly opened piano survives compact layout');
elements['midi-keyboard-close'].emit('click');
browser.XStageMIDIPiano.setSong({bytes:Uint8Array.of(1,2,3),getCurrentTime:()=>1.5,isPlaying:()=>true,previewNote:(note,on)=>{preview.push([note,on]);return true;}});
assert.equal(elements['midi-keyboard-panel'].hidden,true,'Mobile MIDI playback never opens piano automatically');
assert.equal(elements['midi-keyboard-toggle'].hidden,false,'Mobile can still open the piano manually');
elements['midi-keyboard-toggle'].emit('click');
assert.equal(elements['midi-keyboard-panel'].hidden,false,'Mobile manual action opens piano');
const pianoKeys=()=>elements['midi-piano-keys'].children[0].children;
assert.equal(pianoKeys().length,61,'PC compact piano must show exactly 61 keys');
assert.equal(elements['midi-keyboard-notes'].textContent,'C4 E4');
elements['midi-keyboard-channel'].value='0';
elements['midi-keyboard-channel'].emit('change');
assert.equal(elements['midi-keyboard-notes'].textContent,'C4','MIDI channel filter must work');
elements['midi-keyboard-range'].value='128';
elements['midi-keyboard-range'].emit('change');
assert.equal(pianoKeys().length,128,'Full MIDI note range must show 128 keys');
assert.equal(elements['midi-keyboard-oct-up'].disabled,true,'128-note view cannot scroll an octave');
elements['midi-keyboard-range'].value='61';
elements['midi-keyboard-range'].emit('change');
elements['midi-keyboard-oct-up'].emit('click');
assert.equal(pianoKeys().length,61,'Octave navigation must retain 61-note view');
const c4=pianoKeys().find(key=>key.dataset.note==='60');
assert.ok(c4,'The piano must have MIDI C4');
elements['midi-piano-keys'].emit('pointerdown',{target:c4,pointerId:7,button:0});
elements['midi-piano-keys'].emit('pointerup',{pointerId:7});
assert.deepEqual(preview.slice(-2),[[60,true],[60,false]],
  'Touch notes must trigger SoundFont noteOn and noteOff');
elements['midi-instrument'].selectedOptions=[{textContent:'Nylon Guitar'}];
elements['midi-instrument'].emit('change');
assert.equal(elements['midi-instrument-label'],undefined,'Do not render a duplicate instrument label');
elements['midi-keyboard-close'].emit('click');
assert.equal(elements['midi-keyboard-panel'].hidden,true);
browser.XStageMIDIPiano.setSong({bytes:null});
assert.equal(elements['midi-keyboard-toggle'].hidden,true,'MIDI menu control hides for non-MIDI playback');
console.log('PASS: menu MIDI keyboard, no stage toolbar button, PC instrument parity, 61/128 keys, channels, note highlighting, preview and cleanup');

// Verify the actual lyric geometry helper for 16:9 and shorter displays.
{
  const start=app.indexOf('function fitLyricsBelowMidiPiano('),end=app.indexOf('function drawLyrics(){',start);
  assert.ok(start>=0&&end>start);
  const fit=new Function(app.slice(start,end)+'return fitLyricsBelowMidiPiano;')();
  for(const [top,bottom] of [[280,1000],[200,660],[120,340],[200,245]]){
    const result=fit(top,bottom,100,180,76);
    assert.ok(result.font>0);
    assert.ok(result.current-result.font*.8>=top-1e-7,'Current lyric clears the piano');
    assert.ok(result.next+result.font*.8<=bottom+1e-7,'Next lyric clears transport');
    assert.ok(result.next-result.current>=result.font*1.45-1e-7,'Both lines stay separate');
  }
  assert.equal(fit(350,320,100,180,76).font,0);
  assert.ok(ui.includes('scope.XStageRefreshLyricsLayout?.()'));
}

// The TV paint budget must leave transport time and forced layout updates intact.
{
  const start=app.indexOf('let lyricsFrame=0,lastLyricPaint=0;');
  const end=app.indexOf("for(const name of ['play','playing','pause','ended'",start);
  assert.ok(start>=0&&end>start);
  const frames=[],player={paused:false,ended:false};
  let paints=0;
  const window={XStageTvPerformance:{audioPriority:()=>true}};
  const schedule=new Function('window','player','isNativeAndroidTvMode','requestAnimationFrame','drawLyrics',app.slice(start,end)+'return scheduleLyricsDraw;')(window,player,()=>true,fn=>{frames.push(fn);return frames.length;},()=>{paints++;});
  schedule();frames.shift()(100);assert.equal(paints,1);
  schedule();frames.shift()(116);assert.equal(paints,1);
  frames.shift()(144);assert.equal(paints,2);
  window.XStageRefreshLyricsLayout();frames.shift()(150);assert.equal(paints,3,'Keyboard layout forces a new paint');
  player.paused=true;schedule();frames.shift()(155);assert.equal(paints,4,'Pause and seek remain immediately visible');
}

// Move both lyric lines down together, clamped above the actual transport.
{
  const start=app.indexOf('function lowerTvLyricPair('),end=app.indexOf('function drawLyrics(){',start);
  assert.ok(start>=0&&end>start);
  const lower=new Function(app.slice(start,end)+'return lowerTvLyricPair;')();
  assert.deepEqual(lower(300,400,70,800),{current:401.5,next:501.5});
  for(const [current,next,font,bottom] of [[280,380,70,500],[100,170,50,240],[320,420,70,460]]){
    const result=lower(current,next,font,bottom);
    assert.ok(result.current>=current);
    assert.ok(Math.abs((result.next-result.current)-(next-current))<1e-6);
    assert.ok(result.next<=Math.max(next,bottom-font*.85)+1e-6);
  }
  assert.ok(app.includes('lyricCenter=w/2;lyricWidth=w*.91'));
}

// The owner can set the switch while idle; the next MIDI track follows it.
{
 const piano=browser.XStageMIDIPiano;
 piano.setSong({bytes:null});assert.equal(piano.isEnabled(),false);
 assert.equal(piano.setVisible(true),true);assert.equal(piano.isEnabled(),true);
 assert.equal(elements['midi-keyboard-panel'].hidden,true);
 piano.setSong({bytes:Uint8Array.of(1),parsedMidi:{notes:[]}});
 assert.equal(elements['midi-keyboard-panel'].hidden,false);
 piano.setVisible(false);assert.equal(piano.isEnabled(),false);
 assert.equal(elements['midi-piano-keys'].children.length,0);
 piano.setSong({bytes:Uint8Array.of(2)});assert.equal(elements['midi-keyboard-panel'].hidden,true);
}
// Binary lookup includes duplicate timestamps and backward seeks.
{
 const a=app.indexOf('function findTimedLyricIndex('),b=app.indexOf('// Fit a centered pair',a);
 const find=new Function(app.slice(a,b)+'return findTimedLyricIndex;')();
 const lines=[0,1,1,4,8].map(startTime=>({startTime}));
 assert.equal(find(lines,-1),-1);assert.equal(find(lines,1),2);assert.equal(find(lines,10),4);assert.equal(find(lines,.5),0);assert.equal(find([],3),-1);
 const css=read('xstage-ux.css');assert.ok(css.includes('z-index:110!important'));assert.ok(css.includes('.transport-panel #xstage-midi-engine-status'));
}

// The lightweight TV indicator remains visible for actual queued preparation.
{
 const a=app.indexOf('function syncPreloadIndicator(){'),b=app.indexOf('window.XStageSyncPreloadIndicator=',a);
 const flags=new Map(),attrs=new Map();
 const model={loading:false,queuePreload:null,diskQueueTask:null,medleyPrefetch:null};
 const loader={getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v)};
 let layoutRefreshes=0;
 const sync=new Function('state','document','ui','isNativeAndroidTvMode','window',app.slice(a,b)+'return syncPreloadIndicator;')(model,{getElementById:()=>loader},{stage:{classList:{toggle:(k,v)=>flags.set(k,v)}}},()=>true,{XStageRefreshLyricsLayout:()=>{layoutRefreshes++;}});
 sync();assert.equal(attrs.get('aria-hidden'),'true');
 model.queuePreload={};sync();assert.equal(flags.get('queue-preloading'),false);assert.equal(attrs.get('aria-hidden'),'true');
 model.queuePreload=null;model.diskQueueTask={};sync();assert.equal(attrs.get('aria-hidden'),'true');
 model.diskQueueTask=null;sync();assert.equal(attrs.get('aria-hidden'),'true');
 model.loading=true;sync();assert.equal(attrs.get('aria-hidden'),'true');
 const refreshCount=layoutRefreshes;sync();assert.equal(layoutRefreshes,refreshCount,'unchanged indicator must not repaint lyrics');
 console.log('PASS: preload graphic follows foreground and background tasks');
}

// Production TV keyboard geometry, including QR on/off and short screens.
{
 const start=ui.indexOf('function fitTvPiano('),end=ui.indexOf('function layoutTvPiano()',start);
 const fit=new Function(ui.slice(start,end)+'return fitTvPiano;')();
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 for(const [w,h] of [[3840,2160],[1920,1080],[1280,720],[960,540],[640,360]]){
  const stage=rect(10,20,w,h),logo=rect(26,36,Math.min(w*.34,390),Math.min(h*.16,110));
  const qr=rect(10+w-Math.min(w*.24,245)-14,20+Math.min(h*.11,82),Math.min(w*.24,245),Math.min(h*.32,270));
  const clock=rect(qr.left,32,qr.width,32),transport=rect(24,20+h-76,w-28,60);
  for(const right of [[clock,qr],[clock],[]]){
   const result=fit(stage,logo,right,transport);assert.ok(result,'safe band on '+w+'×'+h);
   const piano=rect(stage.left+result.left,stage.top+result.top,result.width,result.height);
   for(const obstacle of [logo,...right,transport])assert.equal(overlaps(piano,obstacle),false,'no overlap '+w+'×'+h);
   assert.ok(piano.bottom<=transport.top-Math.max(72,Math.min(210,h*.31)),'reserve lyrics');
  }
 }
 assert.equal(fit(rect(0,0,100,100),null,[],rect(0,60,100,40)),null);
 // A narrow wordmark inside a wide hero wrapper must not waste the free band.
 const heroBounds=new Function(ui.slice(start,end)+'return visibleTvHeroRect;')();
 for(const [w,h] of [[3840,2160],[1920,1080],[1280,720],[960,540],[640,360]]){
   const stage=rect(0,0,w,h),gap=Math.max(6,Math.min(14,w*.012));
   const wrapper=rect(16,16,Math.min(w*.34,390),90);
   const logo=rect(16,16,Math.min(w*.15,320),36),subtitle=rect(16,52,Math.min(w*.12,250),20);
   const qr=rect(w-Math.min(w*.24,245)-14,70,Math.min(w*.24,245),100);
   const clock=rect(qr.left,12,qr.width,32);
   const transport=rect(14,h-55,w-28,40);
   const nodes={'.stage-hero':wrapper,'.tv-stage-wordmark':wrapper,
     '.tv-stage-wordmark strong':logo,'.tv-stage-wordmark b':subtitle};
   const actual=heroBounds({querySelector:s=>nodes[s]},r=>r||null);
   assert.equal(actual.right,logo.right,'measure the visible text, not the wrapper');
   const result=fit(stage,actual,[clock,qr],transport);
   assert.ok(result,'balanced piano fits '+w+'×'+h);
   assert.ok(Math.abs(result.left-(actual.right+gap))<=1,'use left edge of available band');
   assert.ok(Math.abs(result.left+result.width-(qr.left-gap))<=2,'fill band up to QR');
   for(const obstacle of [logo,subtitle,clock,qr,transport]){
     assert.equal(overlaps(rect(result.left,result.top,result.width,result.height),obstacle),false);
   }
   const meter=rect(16,74,wrapper.width,12);nodes['#stage-viz-left']=meter;
   assert.equal(heroBounds({querySelector:s=>nodes[s]},r=>r||null).right,Math.max(wrapper.right,logo.right),'visible meters still reserve their space');
 }
 console.log('PASS: balanced TV piano fills measured free width at five resolutions');
}


// Delta rendering: unchanged notes never touch the DOM, including 128-key view.
{
 const start=ui.indexOf('function updatePitchHighlights('),end=ui.indexOf('function updateNotes()',start);
 assert.ok(start>=0&&end>start);
 const delta=new Function(ui.slice(start,end)+'return updatePitchHighlights;')();
 const writes=[],keys=new Map(Array.from({length:128},(_,pitch)=>[pitch,{classList:{
   add:cls=>writes.push([pitch,cls,'add']),remove:cls=>writes.push([pitch,cls,'remove'])
 }}]));
 let prior=delta(keys,new Set(),new Set([48,60,64]));
 assert.equal(writes.length,3);
 writes.length=0;
 for(let i=0;i<200;i++)prior=delta(keys,prior,new Set([48,60,64]));
 assert.equal(writes.length,0,'200 unchanged frames must not write any key classes');
 prior=delta(keys,prior,new Set([48,60,67]));
 assert.deepEqual(writes,[[64,'sounding','remove'],[67,'sounding','add']]);
 writes.length=0;prior=delta(keys,prior,new Set());assert.equal(writes.length,3);
 assert.equal(prior.size,0);
 assert.ok(ui.includes('tvMode()?100:50'));
 console.log('PASS: TV piano differential note updates and 10 fps display budget');
}

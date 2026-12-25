// Client of the local X-Stage VISITOR Bridge. No card data is stored here.
export const BASE="http://127.0.0.1:8765";
export const STATUS=Object.freeze({connecting:"กำลังเชื่อมต่อเครื่องอ่านบัตร",no_bridge:"กำลังเชื่อมต่อเครื่องอ่านบัตร",ready:"พร้อมอ่านบัตร",reading:"กำลังอ่านบัตร",saving:"กำลังบันทึก",saved:"บันทึกสำเร็จ · กรุณาถอดบัตร",remove:"กรุณาถอดบัตร",no_reader:"ไม่พบเครื่องอ่านบัตร",offline:"อินเทอร์เน็ตขัดข้อง — รอส่งข้อมูล",off:"ปิดการอ่านบัตรอัตโนมัติ",error:"อ่านบัตรไม่สำเร็จ กรุณาถอดแล้วเสียบใหม่",unpaired:"ยังไม่ได้จับคู่เครื่องอ่านบัตร"});
export async function request(path,{key="",body,fetcher=fetch,timeout=35000}={}){
 const headers={"X-WCS":"1"};if(key)headers.Authorization="Bearer "+key;if(body)headers["Content-Type"]="application/json";
 const r=await fetcher(BASE+path,{method:body?"POST":"GET",headers,body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(timeout)});
 if(!r.ok)throw Object.assign(Error("bridge_"+r.status),{status:r.status});
 return r.json();
}
// Long polling: a pending network request is not slowed down like a background-tab timer.
export async function listen({key,signal,onStatus,onEvent,fetcher=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 let after=0;
 while(!signal.aborted){
  try{
   const r=await request("/events?after="+after,{key,fetcher});if(signal.aborted)return;
   after=r.seq;onStatus(r.status);
   for(const e of r.events)if(e.type!=="status")await onEvent(e);
  }catch(e){
   if(signal.aborted)return;
   if(e.status===401){onStatus("unpaired");return}
   onStatus("no_bridge");await sleep(3000);
  }
 }
}
// Sounds are short WAV clips played by <audio> elements: on iPhone these keep working in silent mode
// and while the camera is running, where Web Audio can be muted or left suspended.
const RATE=22050;
function wav(seconds,sample){
 const n=Math.floor(RATE*seconds),view=new DataView(new ArrayBuffer(44+n*2));
 const text=(at,t)=>{for(let i=0;i<t.length;i++)view.setUint8(at+i,t.charCodeAt(i))};
 text(0,"RIFF");view.setUint32(4,36+n*2,true);text(8,"WAVEfmt ");view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,RATE,true);view.setUint32(28,RATE*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,"data");view.setUint32(40,n*2,true);
 for(let i=0;i<n;i++)view.setInt16(44+i*2,Math.max(-1,Math.min(1,sample(i/RATE)))*32767,true);
 return URL.createObjectURL(new Blob([view],{type:"audio/wav"}));
}
const tone=(hz,seconds)=>wav(seconds,t=>Math.sin(2*Math.PI*hz*t)*.35*Math.min(1,(seconds-t)*40));
// A camera click: two very short bursts of noise, like a shutter opening and closing.
const click=()=>wav(.16,t=>[0,.085].reduce((sum,at)=>sum+(t>=at&&t<at+.045?(Math.random()*2-1)*Math.exp(-(t-at)*110):0),0)*.95);
const clips={},players={};
function clip(kind){return clips[kind]||=kind==="shutter"?click():kind==="silent"?wav(.02,()=>0):tone({read:660,saved:990,error:220}[kind]||660,kind==="error"?.45:.15)}
function player(name){return players[name]||={el:new Audio(),ready:false}}
// Browsers only allow sound after a tap, so a tap unlocks both players for later automatic saves.
export function wakeAudio(){
 try{
  for(const name of ["shutter","notice"]){
   const p=player(name);if(p.ready)continue;
   p.el.src=clip("silent");p.el.play()?.then(()=>{p.ready=true}).catch(()=>{});
  }
 }catch{}
}
export function beep(kind){
 try{
  const p=player(kind==="shutter"?"shutter":"notice");p.el.src=clip(kind);
  p.el.play()?.then(()=>{p.ready=true}).catch(()=>{p.ready=false});
 }catch{}
}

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
let audio;
// Browsers only allow sound after a tap, so the first tap wakes the audio for later automatic saves.
export function wakeAudio(){
 try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return null;audio||=new Ctx();audio.resume?.()?.catch?.(()=>{});return audio}catch{return null}
}
export function beep(kind){
 try{
  if(!wakeAudio())return;
  const o=audio.createOscillator(),g=audio.createGain();o.frequency.value={read:660,saved:990,error:220}[kind]||660;g.gain.value=.08;o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+(kind==="error"?.45:.15));
 }catch{}
}

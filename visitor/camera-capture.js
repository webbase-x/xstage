// Local-only camera preferences and a conservative, lightweight auto-shutter.
// The frame analysis retains only a small grayscale preview in memory.
export const SETTINGS_KEY="visitor-camera-settings-v1";
export const defaults=()=>({cardId:"",qrId:"",mode:"manual",cardLastId:"",qrLastId:""});
export function readSettings(storage){
 try{const v=JSON.parse(storage?.getItem(SETTINGS_KEY)||"{}"),id=k=>typeof v?.[k]==="string"?v[k].slice(0,256):"";return {cardId:id("cardId"),qrId:id("qrId"),mode:v?.mode==="auto"?"auto":"manual",cardLastId:id("cardLastId"),qrLastId:id("qrLastId")}}catch{return defaults()}
}
export function writeSettings(storage,settings){try{if(!storage)return false;storage.setItem(SETTINGS_KEY,JSON.stringify(settings));return true}catch{return false}}
export async function listCameras(media){
 try{return (await media?.enumerateDevices?.()||[]).filter(d=>d.kind==="videoinput"&&d.deviceId).map((d,i)=>({id:d.deviceId,label:d.label||("กล้อง "+(i+1))}));}catch{return []}
}
export function cameraConstraints(id,quality){
 return {audio:false,video:{...(id?{deviceId:{exact:id}}:{facingMode:{ideal:"environment"}}),width:{ideal:quality==="card"?1920:1280},height:{ideal:quality==="card"?1080:720}}}
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const cameraError=name=>Object.assign(Error(name),{name});
const stopStream=stream=>stream?.getTracks?.().forEach(t=>t.stop());
const availableErrors=["NotFoundError","OverconstrainedError","DevicesNotFoundError","ConstraintNotSatisfiedError","NotReadableError","TrackStartError","AbortError","CameraMismatchError"];
export async function actualCamera(media,stream){
 const track=stream.getVideoTracks?.()[0];if(!track)throw cameraError("NotFoundError");
 const devices=await listCameras(media),label=track.label||"",matches=label?devices.filter(d=>d.label===label):[];
 const id=track.getSettings?.().deviceId||(matches.length===1?matches[0].id:"");
 return {id,label:label||devices.find(d=>d.id===id)?.label||"กล้องที่เบราว์เซอร์เปิดให้"};
}
// Exact selection must never silently become a different physical camera.
// An automatic last-used preference may fall back, but explicit selections may not.
export async function requestCamera(media,id,quality,{allowFallback=false,isCurrent=()=>true}={}){
 if(!media?.getUserMedia)throw cameraError("NotSupportedError");
 const acquire=async(requested,minimal=false)=>{
  if(!isCurrent())throw cameraError("CameraCancelled");
  const constraints=minimal&&requested?{audio:false,video:{deviceId:{exact:requested}}}:cameraConstraints(requested,quality);
  const stream=await media.getUserMedia(constraints);
  try{
   if(!isCurrent())throw cameraError("CameraCancelled");
   const actual=await actualCamera(media,stream);
   if(!isCurrent())throw cameraError("CameraCancelled");
   if(requested&&requested!=="default"&&actual.id&&actual.id!==requested)throw cameraError("CameraMismatchError");
   return {stream,actual,fallback:false};
  }catch(e){stopStream(stream);throw e}
 };
 try{return await acquire(id)}
 catch(e){
  if(id&&isCurrent()&&["NotReadableError","TrackStartError","AbortError","CameraMismatchError","OverconstrainedError","ConstraintNotSatisfiedError"].includes(e?.name)){
   await wait(250);
   try{return await acquire(id,true)}catch(retry){e=retry}
  }
  if(id&&allowFallback&&isCurrent()&&availableErrors.includes(e?.name)){await wait(180);return {...await acquire(""),fallback:true}}
  throw e;
 }
}
// Serialize hardware opens and dispose stale streams before opening another camera.
// A short release interval helps browsers/drivers that cannot switch instantly.
export function createCameraQueue(media){
 let tail=Promise.resolve(),generation=0,stream=null,released=0;
 const stop=()=>{generation++;if(stream){stopStream(stream);stream=null;released=Date.now()}};
 return {stop,request(id,quality,options={}){
  stop();const token=generation,isCurrent=()=>token===generation;
  const job=tail.then(async()=>{
   if(!isCurrent())throw cameraError("CameraCancelled");
   if(released)await wait(Math.max(0,220-(Date.now()-released)));
   if(!isCurrent())throw cameraError("CameraCancelled");
   const r=await requestCamera(media,id,quality,{...options,isCurrent});
   if(!isCurrent()){stopStream(r.stream);released=Date.now();throw cameraError("CameraCancelled")}
   stream=r.stream;return r;
  });
  tail=job.catch(()=>{released=Date.now()});return job;
 }};
}
function grayImage(data,w,h){
 const g=new Uint8Array(w*h);for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=(77*data[j]+150*data[j+1]+29*data[j+2])>>8;return g;
}
// Look for long, consistent contrast edges near the four sides of the
// on-screen guide. The search band tolerates a small perspective/position error.
function boundary(g,w,h,vertical,expected,band,start,end){
 const limit=vertical?w:h,other=vertical?h:w,a=Math.max(3,Math.round(expected-band)),b=Math.min(limit-4,Math.round(expected+band));
 let best=null;
 const lo=Math.max(2,Math.round(start)),hi=Math.min(other-3,Math.round(end));
 const step=Math.max(1,Math.floor((hi-lo)/52));
 for(let q=a;q<=b;q++){
  let pos=0,neg=0,sum=0,n=0;
  for(let j=lo;j<=hi;j+=step){const i=vertical?j*w+q:q*w+j,k=vertical?1:w;
   // A short, symmetric gradient preserves both dark and light card outlines.
   const delta=(g[i+2*k]+g[i+k]-g[i-k]-g[i-2*k])/2;
   if(delta>=19)pos++;else if(delta<=-19)neg++;sum+=Math.abs(delta);n++;
  }
  if(!n)continue;
  const consistency=Math.max(pos,neg)/n,contrast=sum/n,score=consistency*Math.min(1,contrast/38);
  if(consistency>=.53&&contrast>=18&&(!best||score>best.score))best={q,score,consistency};
 }
 return best;
}
// Sharpness and tonal spread inside a rectangle of the grayscale preview.
function content(g,w,h,x1,y1,x2,y2){
 let count=0,edges=0,sum=0,sq=0;
 for(let y=Math.max(2,Math.round(y1));y<Math.min(h-2,y2);y+=2)for(let x=Math.max(2,Math.round(x1));x<Math.min(w-2,x2);x+=2){
  const i=y*w+x,v=g[i];sum+=v;sq+=v*v;count++;
  if(Math.max(Math.abs(g[i+1]-g[i-1]),Math.abs(g[i+w]-g[i-w]))>=25)edges++;
 }
 const mean=sum/Math.max(1,count);
 return {mean,variance:sq/Math.max(1,count)-mean*mean,edges:edges/Math.max(1,count)};
}
export function inspectCardFrame(data,w,h,guide){
 if(!w||!h||!guide||data.length<w*h*4)return {ready:false,reason:"frame"};
 const g=grayImage(data,w,h),gw=guide.width,gh=guide.height,cx=w/2,cy=h/2;
 if(gw<60||gh<55)return {ready:false,reason:"frame",gray:g};
 // Card should nearly fill its guide, with each side visible. Ignore corners.
 const x1=cx-gw/2,x2=cx+gw/2,y1=cy-gh/2,y2=cy+gh/2;
 const l=boundary(g,w,h,true,x1,gw*.12,cy-gh*.31,cy+gh*.31),r=boundary(g,w,h,true,x2,gw*.12,cy-gh*.31,cy+gh*.31);
 const t=boundary(g,w,h,false,y1,gh*.12,cx-gw*.31,cx+gw*.31),b=boundary(g,w,h,false,y2,gh*.12,cx-gw*.31,cx+gw*.31);
 // Webcams often lose one or two card edges against a pale desk or glare. When
 // at least two sides and clearly printed content are there, the gate may still
 // shoot after a longer steady hold ("soft").
 const unaligned=()=>{
  const c=content(g,w,h,cx-gw*.4,cy-gh*.4,cx+gw*.4,cy+gh*.4);
  const soft=[l,r,t,b].filter(Boolean).length>=2&&c.mean>=35&&c.mean<=247&&c.variance>=300&&c.edges>=.045;
  return {ready:false,soft,sharp:c.edges,reason:"alignment",gray:g};
 };
 if(!l||!r||!t||!b)return unaligned();
 const rw=r.q-l.q,rh=b.q-t.q;
 if(l.q<x1-1||r.q>x2+1||t.q<y1-1||b.q>y2+1||rw<gw*.75||rh<gh*.75||rw>gw*1.04||rh>gh*1.04||Math.abs((rw/rh)/(gw/gh)-1)>.13||Math.abs((l.q+r.q)/2-cx)>gw*.08||Math.abs((t.q+b.q)/2-cy)>gh*.08)return unaligned();
 // A boundary alone is insufficient: expect sharply printed content, not
 // an empty sheet, dark frame, flat screen or overexposed/blurred rectangle.
 const c=content(g,w,h,l.q+rw*.1,t.q+rh*.1,r.q-rw*.1,b.q-rh*.1);
 if(c.mean<35||c.mean>247||c.variance<105||c.edges<.025)return {ready:false,reason:"quality",gray:g};
 return {ready:true,reason:"ready",sharp:c.edges,gray:g,box:[l.q,t.q,r.q,b.q]};
}
// Shoot as soon as the card is still. A shaky hand never gets there, so once a
// card has been in view for maxWaitMs the next comparatively sharp frame is taken.
export function createAutoGate({holdMs=650,softHoldMs=1500,maxWaitMs=2200,softMaxWaitMs=3200,graceMs=600,minFrames=4}={}){
 let previous=null,box=null,since=0,frames=0,first=null,seen=0,found=0,best=0;
 const reset=()=>{previous=null;box=null;since=0;frames=0;first=null;seen=0;found=0;best=0};
 return {reset,update(result,now=Date.now()){
  if(!result?.ready&&!result?.soft){
   // Shaking drops the odd frame; keep the waiting time across short gaps.
   if(first!==null&&now-seen<=graceMs){previous=null;return {capture:false,progress:0}}
   reset();return {capture:false,progress:0};
  }
  const soft=!result.ready;
  if(first===null)first=now;seen=now;found++;
  let stable=false;
  if(previous&&result.gray.length===previous.length){
   let delta=0,n=0;for(let i=0;i<previous.length;i+=7){delta+=Math.abs(previous[i]-result.gray[i]);n++}
   stable=delta/n<=(soft?8:7)&&(!box||!result.box||result.box.every((v,i)=>Math.abs(v-box[i])<=6));
  }
  if(!stable){since=now;frames=1}else frames++;
  previous=result.gray;box=result.box||null;
  const sharp=result.sharp||0;best=Math.max(best*.97,sharp);
  const hold=soft?softHoldMs:holdMs,limit=soft?softMaxWaitMs:maxWaitMs,waited=now-first;
  const still=frames>=minFrames&&now-since>=hold;
  const forced=found>=minFrames&&waited>=limit&&(sharp>=best*.9||waited>=limit+1200);
  const progress=Math.min(1,Math.max((now-since)/hold,waited/limit));
  const capture=still||forced;
  if(capture)reset();
  return {capture,progress};
 }};
}

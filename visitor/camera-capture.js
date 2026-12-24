// Local-only camera preferences and a conservative, lightweight auto-shutter.
// The frame analysis retains only a small grayscale preview in memory.
export const SETTINGS_KEY="visitor-camera-settings-v1";
export const defaults=()=>({cardId:"",qrId:"",mode:"manual"});
export function readSettings(storage){
 try{const v=JSON.parse(storage?.getItem(SETTINGS_KEY)||"{}");return {cardId:typeof v.cardId==="string"?v.cardId.slice(0,256):"",qrId:typeof v.qrId==="string"?v.qrId.slice(0,256):"",mode:v.mode==="auto"?"auto":"manual"}}catch{return defaults()}
}
export function writeSettings(storage,settings){try{if(!storage)return false;storage.setItem(SETTINGS_KEY,JSON.stringify(settings));return true}catch{return false}}
export async function listCameras(media){
 try{return (await media?.enumerateDevices?.()||[]).filter(d=>d.kind==="videoinput"&&d.deviceId).map((d,i)=>({id:d.deviceId,label:d.label||( "กล้อง "+(i+1))}));}catch{return []}
}
export function cameraConstraints(id,quality){
 return {audio:false,video:{...(id?{deviceId:{exact:id}}:{facingMode:{ideal:"environment"}}),width:{ideal:quality==="card"?1920:1280},height:{ideal:quality==="card"?1080:720}}}
}
// A disconnected or no-longer-available saved camera falls back, without
// deleting the preference. Permission denial must never trigger another prompt.
export async function requestCamera(media,id,quality){
 if(!media?.getUserMedia)throw Error("camera unavailable");
 try{return {stream:await media.getUserMedia(cameraConstraints(id,quality)),fallback:false}}
 catch(e){if(id&&["NotFoundError","OverconstrainedError","DevicesNotFoundError","ConstraintNotSatisfiedError","NotReadableError","TrackStartError"].includes(e?.name))return {stream:await media.getUserMedia(cameraConstraints("",quality)),fallback:true};throw e}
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
export function inspectCardFrame(data,w,h,guide){
 if(!w||!h||!guide||data.length<w*h*4)return {ready:false,reason:"frame"};
 const g=grayImage(data,w,h),gw=guide.width,gh=guide.height,cx=w/2,cy=h/2;
 if(gw<60||gh<55)return {ready:false,reason:"frame",gray:g};
 // Card should nearly fill its guide, with each side visible. Ignore corners.
 const x1=cx-gw/2,x2=cx+gw/2,y1=cy-gh/2,y2=cy+gh/2;
 const l=boundary(g,w,h,true,x1,gw*.12,cy-gh*.31,cy+gh*.31),r=boundary(g,w,h,true,x2,gw*.12,cy-gh*.31,cy+gh*.31);
 const t=boundary(g,w,h,false,y1,gh*.12,cx-gw*.31,cx+gw*.31),b=boundary(g,w,h,false,y2,gh*.12,cx-gw*.31,cx+gw*.31);
 if(!l||!r||!t||!b)return {ready:false,reason:"alignment",gray:g};
 const rw=r.q-l.q,rh=b.q-t.q;
 if(l.q<x1-1||r.q>x2+1||t.q<y1-1||b.q>y2+1||rw<gw*.75||rh<gh*.75||rw>gw*1.04||rh>gh*1.04||Math.abs((rw/rh)/(gw/gh)-1)>.13||Math.abs((l.q+r.q)/2-cx)>gw*.08||Math.abs((t.q+b.q)/2-cy)>gh*.08)return {ready:false,reason:"alignment",gray:g};
 // A boundary alone is insufficient: expect sharply printed content, not
 // an empty sheet, dark frame, flat screen or overexposed/blurred rectangle.
 let count=0,edges=0,sum=0,sq=0;
 for(let y=Math.max(2,Math.round(t.q+rh*.1));y<Math.min(h-2,b.q-rh*.1);y+=2)for(let x=Math.max(2,Math.round(l.q+rw*.1));x<Math.min(w-2,r.q-rw*.1);x+=2){
  const i=y*w+x,v=g[i];sum+=v;sq+=v*v;count++;
  if(Math.max(Math.abs(g[i+1]-g[i-1]),Math.abs(g[i+w]-g[i-w]))>=25)edges++;
 }
 const mean=sum/Math.max(1,count),variance=sq/Math.max(1,count)-mean*mean;
 if(mean<35||mean>247||variance<105||edges/Math.max(1,count)<.025)return {ready:false,reason:"quality",gray:g};
 return {ready:true,reason:"ready",gray:g,box:[l.q,t.q,r.q,b.q]};
}
export function createAutoGate({holdMs=650,minFrames=4}={}){
 let previous=null,box=null,since=0,frames=0;
 const reset=()=>{previous=null;box=null;since=0;frames=0};
 return {reset,update(result,now=Date.now()){
  if(!result?.ready){reset();return {capture:false,progress:0}}
  let stable=false;
  if(previous&&result.gray.length===previous.length&&box){
   let delta=0,n=0;for(let i=0;i<previous.length;i+=7){delta+=Math.abs(previous[i]-result.gray[i]);n++}
   stable=delta/n<=4.5&&result.box.every((v,i)=>Math.abs(v-box[i])<=3);
  }
  if(!stable){since=now;frames=1}else frames++;
  previous=result.gray;box=result.box;
  const progress=Math.min(1,(now-since)/holdMs);
  const capture=frames>=minFrames&&progress>=1;
  if(capture)reset();
  return {capture,progress};
 }};
}

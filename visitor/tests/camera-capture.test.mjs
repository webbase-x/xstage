import assert from "node:assert/strict";
import {guideSize} from "../card-ocr.js";
import * as C from "../camera-capture.js";
const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
assert.deepEqual(C.readSettings(storage),C.defaults());
const prefs={...C.defaults(),cardId:"usb-card",qrId:"rear-qr",mode:"auto"};assert.ok(C.writeSettings(storage,prefs));assert.deepEqual(C.readSettings(storage),prefs);
assert.equal(C.writeSettings(null,prefs),false);
assert.deepEqual(await C.listCameras({enumerateDevices:async()=>[{kind:"audioinput",deviceId:"mic",label:"Mic"},{kind:"videoinput",deviceId:"usb-card",label:"USB camera"},{kind:"videoinput",deviceId:"rear-qr",label:""}]}),[{id:"usb-card",label:"USB camera"},{id:"rear-qr",label:"กล้อง 2"}]);
const requests=[],tracks=[];let missing=false,mismatch=false,busyOnce=false;
const media={getUserMedia:async c=>{
 requests.push(c);const wanted=c.video.deviceId?.exact;
 if(missing&&wanted)throw Object.assign(Error(),{name:"NotFoundError"});
 if(busyOnce){busyOnce=false;throw Object.assign(Error(),{name:"NotReadableError"})}
 const id=mismatch?"wrong-camera":wanted||"rear-qr",track={label:id,getSettings:()=>({deviceId:id}),stopped:false,stop(){this.stopped=true}};tracks.push(track);
 return {getTracks:()=>[track],getVideoTracks:()=>[track]};
}};
let result=await C.requestCamera(media,prefs.cardId,"card");assert.equal(result.actual.id,"usb-card");assert.equal(result.fallback,false);
assert.equal(requests[0].video.deviceId.exact,"usb-card");assert.equal(requests[0].video.width.ideal,1920);
missing=true;await assert.rejects(C.requestCamera(media,prefs.qrId,"qr"),{name:"NotFoundError"});
result=await C.requestCamera(media,prefs.qrId,"qr",{allowFallback:true});assert.equal(result.fallback,true);assert.equal(result.actual.id,"rear-qr");assert.equal(requests.at(-1).video.facingMode.ideal,"environment");assert.equal(requests.at(-1).video.width.ideal,1280);
missing=false;mismatch=true;const prior=tracks.length;await assert.rejects(C.requestCamera(media,"usb-card","card"),{name:"CameraMismatchError"});assert.equal(tracks.length,prior+2);assert.ok(tracks.slice(prior).every(t=>t.stopped));assert.equal(requests.at(-1).video.deviceId.exact,"usb-card");
mismatch=false;busyOnce=true;result=await C.requestCamera(media,"usb-card","card");assert.equal(result.actual.id,"usb-card");
let permission=0;await assert.rejects(C.requestCamera({getUserMedia:async()=>{permission++;throw Object.assign(Error(),{name:"NotAllowedError"})}},"usb-card","card",{allowFallback:true}));assert.equal(permission,1);
const queue=C.createCameraQueue(media),first=await queue.request("usb-card","card");const second=await queue.request("rear-qr","qr");assert.equal(first.stream.getVideoTracks()[0].stopped,true);assert.equal(second.actual.id,"rear-qr");
const stale=queue.request("usb-card","card");const current=queue.request("rear-qr","card");await assert.rejects(stale,{name:"CameraCancelled"});assert.equal((await current).actual.id,"rear-qr");queue.stop();assert.ok(tracks.at(-1).stopped);
function frame(w,h,{blank=false,dx=0,card=true,blur=false,outside=false}={}){
 const g=guideSize(w,h),data=new Uint8ClampedArray(w*h*4);const paint=(x,y,c)=>{const i=(y*w+x)*4;data[i]=data[i+1]=data[i+2]=c;data[i+3]=255};
 const l=Math.round(w/2-g.width*(outside?.54:.45)+dx),r=Math.round(w/2+g.width*(outside?.54:.45)+dx),t=Math.round(h/2-g.height*.45),b=Math.round(h/2+g.height*.45);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const inside=card&&x>=l&&x<=r&&y>=t&&y<=b;let v=inside?222:53;
  // Synthetic fine print/portrait structure, no personal information.
  if(inside&&!blank&&x>l+12&&x<r-12&&y>t+12&&y<b-12&&((y%13<3&&x%11<8)||(x>l+(r-l)*.7&&y>t+14&&y<t+(b-t)*.48)))v=blur?212:55;
  paint(x,y,v);
 }
 return C.inspectCardFrame(data,w,h,g)
}
for(const [w,h] of [[320,180],[180,320],[320,240]]){
 const good=frame(w,h);assert.equal(good.ready,true,JSON.stringify({w,h,reason:good.reason,box:good.box}));
 assert.equal(frame(w,h,{blank:true}).ready,false);
 assert.equal(frame(w,h,{card:false}).ready,false);
 assert.equal(frame(w,h,{blur:true}).ready,false);
 assert.equal(frame(w,h,{outside:true}).ready,false);
 assert.equal(frame(w,h,{dx:32}).ready,false);
 const gate=C.createAutoGate();for(let i=0;i<4;i++)assert.equal(gate.update(good,i*190).capture,false);
 assert.equal(gate.update(good,760).capture,true);assert.equal(gate.update(good,950).capture,false);
 const moving=C.createAutoGate();for(let i=0;i<8;i++)assert.equal(moving.update(frame(w,h,{dx:i%2?14:0,card:true}),i*230).capture,false);
 // A trembling hand is shot after the maximum wait, even with a dropped frame.
 const shaky=C.createAutoGate();let shot=0;
 for(let i=0;i<16&&!shot;i++){const f=i===5?{ready:false}:{ready:true,sharp:.1,box:[i%2*14,0,0,0],gray:new Uint8Array(700).fill(i%2?200:20)};if(shaky.update(f,i*230).capture)shot=i*230}
 assert.ok(shot>=2200&&shot<=2600,String(shot));
 const gone=C.createAutoGate();for(let i=0;i<4;i++)gone.update(good,i*100);for(let i=4;i<20;i++)assert.equal(gone.update({ready:false},i*230).capture,false);
 assert.equal(gone.update(good,5000).capture,false);
}
// A card with two edges lost (pale desk) still shoots, but only after a longer steady hold.
{const w=320,h=240,g=guideSize(w,h),data=new Uint8ClampedArray(w*h*4);
 const l=Math.round(w/2-g.width*.45),t=Math.round(h/2-g.height*.45),b=Math.round(h/2+g.height*.45);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const inside=x>=l&&y>=t&&y<=b;let v=inside?222:53;if(inside&&x>l+12&&x<w-40&&y>t+12&&y<b-12&&y%13<3&&x%11<8)v=55;const i=(y*w+x)*4;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255}
 const partial=C.inspectCardFrame(data,w,h,g);assert.equal(partial.ready,false);assert.equal(partial.soft,true);
 const gate=C.createAutoGate();for(let i=0;i<7;i++)assert.equal(gate.update(partial,i*190).capture,false);
 assert.equal(gate.update(partial,1520).capture,true);
}
console.log("PASS: separate saved cameras, fallback, permission denial, landscape/portrait card detection, blur/blank/crop rejection and one-shot stability gate");

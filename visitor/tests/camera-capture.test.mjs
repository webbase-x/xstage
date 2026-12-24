import assert from "node:assert/strict";
import {guideSize} from "../card-ocr.js";
import * as C from "../camera-capture.js";
const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
assert.deepEqual(C.readSettings(storage),C.defaults());
const prefs={cardId:"usb-card",qrId:"rear-qr",mode:"auto"};assert.ok(C.writeSettings(storage,prefs));assert.deepEqual(C.readSettings(storage),prefs);
assert.equal(C.writeSettings(null,prefs),false);
assert.deepEqual(await C.listCameras({enumerateDevices:async()=>[{kind:"audioinput",deviceId:"mic",label:"Mic"},{kind:"videoinput",deviceId:"usb-card",label:"USB camera"},{kind:"videoinput",deviceId:"rear-qr",label:""}]}),[{id:"usb-card",label:"USB camera"},{id:"rear-qr",label:"กล้อง 2"}]);
const requests=[],track={stop(){}},stream={getTracks:()=>[track]};let missing=false;
const media={getUserMedia:async c=>{requests.push(c);if(missing&&c.video.deviceId)throw Object.assign(Error(),{name:"NotFoundError"});return stream}};
assert.deepEqual(await C.requestCamera(media,prefs.cardId,"card"),{stream,fallback:false});
assert.equal(requests[0].video.deviceId.exact,"usb-card");assert.equal(requests[0].video.width.ideal,1920);
missing=true;assert.deepEqual(await C.requestCamera(media,prefs.qrId,"qr"),{stream,fallback:true});assert.equal(requests.at(-1).video.facingMode.ideal,"environment");assert.equal(requests.at(-1).video.width.ideal,1280);
let permission=0;await assert.rejects(C.requestCamera({getUserMedia:async()=>{permission++;throw Object.assign(Error(),{name:"NotAllowedError"})}},"usb-card","card"));assert.equal(permission,1);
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
 const moving=C.createAutoGate();for(let i=0;i<8;i++)assert.equal(moving.update(frame(w,h,{dx:i%2?6:0}),i*230).capture,false);
}
console.log("PASS: separate saved cameras, fallback, permission denial, landscape/portrait card detection, blur/blank/crop rejection and one-shot stability gate");

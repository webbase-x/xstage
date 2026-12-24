/* Synthetic on-device OCR/portrait cropping regression. No real card or network. */
import assert from "node:assert/strict";
import fs from "node:fs";
import * as Card from "../card-ocr.js";
for(const [raw,expected] of [
 ["บัตรพนักงาน\nน.ส. สมมติ ตัวอย่าง\nเลขประจำตัว 1234567890123","น.ส. สมมติ ตัวอย่าง"],
 ["ชื่อ: สมชาย\nนามสกุล: ใจดี","สมชาย ใจดี"],
 ["พล.ต.อ. สมมติ ตัวอย่าง","พล.ต.อ. สมมติ ตัวอย่าง"],
 ["สมมติ ตัวอย่าง","สมมติ ตัวอย่าง"],
 ["Mr. John Sample","Mr. John Sample"],
 ["บัตรพนักงาน\nบริษัท ตัวอย่าง\nตำแหน่ง: พนักงาน",""],
 ["เลขประจำตัว 1234567890123\nที่อยู่ บ้านเลขที่ 5",""],
 ["ข้อความอ่านได้\nข้อมูลทั่วไป",""],
 ["น.ส. สมมติ ตัวอย่าง\nName: Jane Sample","น.ส. สมมติ ตัวอย่าง"],
 ["นายทะเบียนจังหวัส สงขลา Songkhla",""],
 ["นายทะเบียนจังหวัด สงขลา",""],
 ["นาย สมมติ ตัวอย่าง\nนายทะเบียนจังหวัส สงขลา Songkhla","นาย สมมติ ตัวอย่าง"],
 ["นาย สมมติ ตัวอย่าง John Sample","นาย สมมติ ตัวอย่าง"],
])assert.equal(Card.readVisitorName(raw).name,expected,raw);
assert.equal(Card.normalizeVisitorName("  สมมติ  ตัวอย่าง "), "สมมติ ตัวอย่าง");
assert.equal(Card.cardInputSafe("1234567890123"),false);
assert.equal(Card.cardInputSafe("ที่อยู่ บ้านเลขที่ 5"),false);
assert.equal(Card.cardInputSafe("สมมติ ตัวอย่าง"),true);
assert.equal(Card.cardInputSafe("นายทะเบียนจังหวัส สงขลา Songkhla"),false);
let crops=[],created=[],modelCalls=[],closed=0;
function fakeCanvas(){
 const c={width:0,height:0,toDataURL:()=> "data:image/jpeg;base64,/9j/synthetic",getContext:()=>({drawImage(...args){if(args.length===9)crops.push(args.slice(1))},translate(){},rotate(a){c.angle=Math.round(a*180/Math.PI)},getImageData(){return {data:new Uint8ClampedArray([120,120,120,255])}},putImageData(){}})};
 created.push(c);return c;
}
globalThis.document={createElement(kind){assert.equal(kind,"canvas");return fakeCanvas()}};
const card={width:1000,height:630};
globalThis.window={FaceDetector:class{async detect(){return [{boundingBox:{x:100,y:120,width:120,height:150}}]}}};
assert.ok(await Card.scanFace(card,0));
let crop=crops.at(-1);
assert.ok(crop[2]<card.width*.5&&crop[3]<card.height*.7);
assert.ok(created.every(c=>c.width===0&&c.height===0));
// A vertically framed card with its printed top pointing right needs
// exactly a 270° rotation, then one confirmed portrait detection.
const vertical={width:630,height:1000},faceAttempts=[];
assert.deepEqual(Card.angles(vertical),[270,90,0,180]);
assert.equal(Card.angles(card)[0],0);
window.FaceDetector=class{async detect(c){
 faceAttempts.push(c.angle||0);
 return [{boundingBox:{x:100,y:120,width:120,height:150},keypoints:[{x:.40,y:.25},{x:.60,y:.25},{x:.50,y:.36},{x:.50,y:.50}]}];
}};
const firstPortrait=await Card.scanCardPortrait(vertical,undefined);
assert.equal(firstPortrait.angle,270);assert.deepEqual(faceAttempts,[270]);
assert.ok(created.every(c=>c.width===0&&c.height===0));
for(const captureAngle of [90,180,270]){
 window.FaceDetector=class{async detect(c){
  const a=(captureAngle+(c.angle||0))%360;
  const points=[{x:.40,y:.25},{x:.60,y:.25},{x:.50,y:.36},{x:.50,y:.50}];
  const keypoints=points.map(p=>a===90?{x:1-p.y,y:p.x}:a===180?{x:1-p.x,y:1-p.y}:a===270?{x:p.y,y:1-p.x}:p);
  return [{boundingBox:{x:100,y:120,width:120,height:150},keypoints}];
 }};
 const result=await Card.scanCardPortrait(card,0,()=>{},[],false,true);
 assert.equal(result.angle,(360-captureAngle)%360,"reject inverted/sideways keypoints even when OCR favors 0");
 assert.equal(result.method,"face");
}
window.FaceDetector=class{async detect(){return []}};
window.FaceDetection=class{
 setOptions(options){this.options=options;modelCalls.push(options.modelSelection)}onResults(cb){this.cb=cb}
 async send(){await Promise.resolve();this.cb({detections:this.options.modelSelection===0?[{boundingBox:{xCenter:.21,yCenter:.45,width:.15,height:.25}}]:[]})}
 async close(){closed++}
};
assert.ok(await Card.scanFace(card,0));assert.deepEqual(modelCalls,[1,0]);assert.equal(closed,1);
window.FaceDetection=class{setOptions(){}onResults(cb){this.cb=cb}async send(){this.cb({detections:[{boundingBox:{xCenter:.2,yCenter:.45,width:.14,height:.25}},{boundingBox:{xCenter:.8,yCenter:.45,width:.14,height:.25}}]})}async close(){}};
assert.equal(await Card.scanFace(card,0),"","similarly sized faces must not be guessed");
assert.equal(await Card.normalizeCardPhoto("data:text/html;base64,c3ludGhldGlj"),"");
globalThis.Image=class{set src(v){this.naturalWidth=240;this.naturalHeight=320;queueMicrotask(()=>this.onload?.())}removeAttribute(){}};
assert.ok(await Card.normalizeCardPhoto("data:image/jpeg;base64,/9j/AA=="));
assert.ok(await Card.normalizeCardPhoto("/9j/AA=="));
assert.ok(await Card.rotatePortraitPhoto("/9j/AA==",180));
assert.equal(await Card.rotatePortraitPhoto("invalid",180),"");
assert.ok(created.every(c=>c.width===0&&c.height===0));
const source=fs.readFileSync(new URL("../app.js",import.meta.url),"utf8");
assert.match(source,/rpc\("checkin",state\.org,payload\)/);
const payloadLine=source.match(/const payload=\{visitor_name:d\.visitor_name[^\n]+/)?.[0];assert.ok(payloadLine);assert.doesNotMatch(payloadLine,/face|photo|cardCapture|\.\.\.d/);
assert.match(source,/printPass\(v,face\)/);
assert.doesNotMatch(source,/rpc\("checkin"[^\n]*\bface\b/);
assert.match(source,/function clearCardCapture\(\)\{Card\.release\(state\.cardCapture\);/);
assert.doesNotMatch(source,/capturePortrait|portrait-camera|openCamera\(true\)/);
assert.match(source,/scanCardPortrait\(card,portraitStart,progress,portraitLayout,false,reliable,portraitPrepared\)/);
console.log("PASS: Thai/English name parsing, private-text rejection, raw/URI chip portrait, native/MediaPipe crop, alternate model, ambiguous faces, precise camera guide, canvas cleanup, local-only portrait and print");

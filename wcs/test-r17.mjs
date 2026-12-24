import assert from 'node:assert/strict';
import {readCardText,cardInputSafe,hasIdentifier,guideSize,gatewayStatus} from './card-ocr-r17.js';
const examples=[
 ["บัตรนักเรียน\nนายสมชาย ใจดี\nเลขประจำตัว 123-456","นายสมชาย ใจดี"],
 ["ชื่อ-สกุล: น.ส. สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["ชื่อจริง: สมชาย\nนามสกุล: ใจดี","สมชาย ใจดี"],
 ["ชื่อ: เด็กหญิงสมใจ นามสกุล: ตัวอย่าง","เด็กหญิงสมใจ ตัวอย่าง"],
 ["บัตรพนักงาน\nพล.ต.อ. สมชาย ใจดี","พล.ต.อ. สมชาย ใจดี"],
 ["Name: John\nSurname: Sample","John Sample"],
 ["ข้อความทั่วไป\nเลขประจำตัว 1-2345-67890-12-3\nที่อยู่ บ้านเลขที่ 123","ข้อความทั่วไป"],
 ["ชื่อ–สกุล\nสมชาย ใจดี","สมชาย ใจดี"],
 ["นางสาวสมหญิง\nใจงาม","นางสาวสมหญิง ใจงาม"],
 ["โรงเรียนทดสอบ\nด. ญ. เด็กดี ทดสอบ","ด. ญ. เด็กดี ทดสอบ"],
 ["บัตรพนักงาน\nร.ต.อ. สมชาย ใจดี วันเกิด 1 ม.ค.","ร.ต.อ. สมชาย ใจดี"],
 ["ชื่อตัว: อนันต์\nสกุล: ทดสอบ","อนันต์ ทดสอบ"],
 ["Mr. John Sample","Mr. John Sample"],
 ["นายแพทย์ สมชาย ใจดี","นายแพทย์ สมชาย ใจดี"],
 ["ผศ. สมชาย ใจดี","ผศ. สมชาย ใจดี"],
 ["เลขบัตร ๑-๒๓๔๕-๖๗๘๙๐-๑๒-๓\nบ้านเลขที่ 25",""],
 ["บัตรนักศึกษา\nข้อความที่อ่านได้","ข้อความที่อ่านได้"],
 ["ชื่อ-นามสกุล: นางสาวสมมติ ตัวอย่าง\nAddress 123","นางสาวสมมติ ตัวอย่าง"],
 ["ชื่อ: สมชาย\nสกุล: ใจดี\nName: John Sample","สมชาย ใจดี"],
 ["พ.ต.ท. สมชาย ใจดี","พ.ต.ท. สมชาย ใจดี"],
 ["นาย สมชาย ใจดี","นาย สมชาย ใจดี"]
];
for(const [raw,expected] of examples)assert.equal(readCardText(raw).text,expected,raw);
assert.equal(cardInputSafe("น.ส. สมมติ ตัวอย่าง"),true);
assert.equal(cardInputSafe("เลขประจำตัว 1-2345-67890-12-3"),false);
assert.equal(cardInputSafe("ที่อยู่ บ้านเลขที่ 12"),false);
assert.equal(hasIdentifier("๑-๒๓๔๕-๖๗๘๙๐-๑๒-๓"),true);
assert.equal(hasIdentifier("ทะเบียน 1234"),false);
assert.equal(guideSize(1920,1080).portrait,false);
assert.equal(guideSize(1080,1920).portrait,true);
assert.ok(Math.abs(guideSize(1920,1080).width/guideSize(1920,1080).height-85.6/54)<.001);
assert.equal(await gatewayStatus({error:"ocr_not_configured"},null),"ยังไม่ได้ตั้งค่า Typhoon API");
assert.equal(await gatewayStatus({}, {context:new Response(JSON.stringify({error:"ocr_provider_error",provider_status:401}),{status:502})}),"Typhoon API ไม่อนุญาต");
console.log("PASS", examples.length+10, "synthetic parser/privacy/guide/diagnostic assertions");
import {scanText,scanFace,captureVideo,manualCrop,release,rotate} from './card-ocr-r17.js';
let rotations=[],localCalls=0,closed=0;
function fakeCanvas(){const c={width:0,height:0,toDataURL:()=> 'data:image/jpeg;base64,c3ludGhldGlj',getContext:()=>({drawImage(){},translate(){},rotate(r){rotations.push(Math.round(r*180/Math.PI))},getImageData(){return {data:new Uint8ClampedArray([120,120,120,255])}},putImageData(){}})};return c}
globalThis.document={createElement(kind){assert.equal(kind,'canvas');return fakeCanvas()}};
globalThis.window={Tesseract:{createWorker:async()=>({recognize:async()=>{localCalls++;return {data:{text:localCalls===2?'น.ส. ทดสอบ สำรอง':'ข้อความอ่านได้',confidence:localCalls===2?92:70}}},terminate:async()=>{closed++}})}};
const card=captureVideo({videoWidth:1080,videoHeight:1920});
assert.ok(card.height>card.width);
let r=await scanText(card,async(image,signal)=>{assert.ok(image.startsWith('data:image/jpeg;base64,'));assert.equal(signal.aborted,false);return {data:{text:'นาย ทดสอบ ตัวอย่าง'}}});
assert.equal(r.name,'นาย ทดสอบ ตัวอย่าง');assert.equal(localCalls,0);
r=await scanText(card,async()=>({data:{text:'ข้อความจากบัตร'}}));
assert.equal(r.name,'น.ส. ทดสอบ สำรอง');assert.equal(localCalls,2);assert.equal(closed,1);
assert.ok(rotations.includes(90)&&rotations.includes(270));
window.FaceDetector=class{async detect(){return [{boundingBox:{x:100,y:80,width:80,height:90}}]}};
assert.ok(await scanFace(card,90));
window.FaceDetector=class{async detect(){return []}};
window.FaceDetection=class{setOptions(){}onResults(cb){this.cb=cb}async send(){this.cb({detections:[{boundingBox:{xCenter:.2,yCenter:.4,width:.15,height:.2}}]})}async close(){closed++}};
assert.ok(await scanFace(card,90));assert.equal(closed,2);
window.FaceDetection=class{setOptions(){}onResults(cb){this.cb=cb}async send(){this.cb({detections:[]})}async close(){}};
assert.equal(await scanFace(card,0),"");
assert.ok(manualCrop(card,{x:.3,y:.5,size:.2,angle:90}));
const rot=rotate(card,90);assert.equal(rot.width,card.height);release(rot);assert.equal(rot.width,0);release(card);assert.equal(card.height,0);
console.log("PASS 15 mock OCR/camera/face/crop assertions");

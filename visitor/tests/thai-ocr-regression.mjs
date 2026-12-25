/* Synthetic text and worker tests. No real ID card, camera, network or Thai OCR model. */
import assert from "node:assert/strict";
import {readVisitorName,detectNamePrefix,scanLocalText,enhanceTextImage,nameRegions,textSideRegions,prepareLocalOcr,angles} from "../card-ocr.js";
const cases=[
 ["ชื่อ-นามสกุล นายสมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ชื่อ และ นามสกุล: นางสาว สมมติ ตัวอย่าง","นางสาว สมมติ ตัวอย่าง"],
 ["ชื่อ\nนาย สมมติ\nนามสกุล\nตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ชื่อ: สมมติ นามสกุล: ตัวอย่าง","สมมติ ตัวอย่าง"],
 ["ชื่อ : นายสมมติ นามสกุล : ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ชื่อ: นายสมมติ ตัวอย่าง\nนามสกุล: ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["นาย\nสมมติ\nตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["น า ย สมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["นาง สาว สมมติ ตัวอย่าง","นางสาว สมมติ ตัวอย่าง"],
 ["น.ส.สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["น . ส . สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["นส สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["น. ส สมมติ ตัวอย่าง","น.ส. สมมติ ตัวอย่าง"],
 ["ดช สมมติ ตัวอย่าง","ด.ช. สมมติ ตัวอย่าง"],
 ["ด.ญ. สมมติ ตัวอย่าง","ด.ญ. สมมติ ตัวอย่าง"],
 ["ดร สมมติ ตัวอย่าง","ดร. สมมติ ตัวอย่าง"],
 ["ผศ. ดร. สมมติ ตัวอย่าง","ผศ. ดร. สมมติ ตัวอย่าง"],
 ["ผู้ช่วยศาสตราจารย์ ดร. สมมติ ตัวอย่าง","ผู้ช่วยศาสตราจารย์ ดร. สมมติ ตัวอย่าง"],
 ["พ . ต . อ . สมมติ ตัวอย่าง","พ.ต.อ. สมมติ ตัวอย่าง"],
 ["ว่าที่ ร.ต. สมมติ ตัวอย่าง","ว่าที่ ร.ต. สมมติ ตัวอย่าง"],
 ["นาวาอากาศเอก สมมติ ตัวอย่าง","นาวาอากาศเอก สมมติ ตัวอย่าง"],
 ["นพ. สมมติ ตัวอย่าง","นพ. สมมติ ตัวอย่าง"],
 ["พญ สมมติ ตัวอย่าง","พญ. สมมติ ตัวอย่าง"],
 ["นายแพทย์สมมติ ตัวอย่าง","นายแพทย์ สมมติ ตัวอย่าง"],
 ["คุณธรรม ใจดี","คุณธรรม ใจดี"],
 ["นาย ศิริพร ตัวอย่าง","นาย ศิริพร ตัวอย่าง"],
 ["ศิริพร ตัวอย่าง","ศิริพร ตัวอย่าง"],
 ["นาย อนงค์ ตัวอย่าง","นาย อนงค์ ตัวอย่าง"],
 ["นาย สมมติ ตัวอย่าง เลขประจำตัว 1234567890123","นาย สมมติ ตัวอย่าง"],
 ["นายทะเบียน จังห วัด สงขลา",""],
 ["นายทะเบยน สงขลา",""],
 ["นายทะเบียนจังหวัด สงขลา",""],
 ["นายทะเบียน\nราษฎร สงขลา",""],
 ["ชื่อ: ผู้รับรองบัตร สมมติ",""],
 ["ชือ นายกิตติศักดิ์\n=\nนามสกุล แสงสว่าง","นาย กิตติศักดิ์ แสงสว่าง"],
 ["ชื อสกุล นายสมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["โรงเรียน ตัวอย่าง\nตำแหน่ง พนักงาน\nที่อยู่ สงขลา",""],
 ["นาย สมมติ ตัวอย่าง\nนาย มานะ ใจดี",""],
 ["นาย มานะ ใจดี\nชื่อสกุล นายสมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["Mr. John Sample\nนาย สมมติ ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ชื่อ: John\nLast name: Sample\nชื่อ: สมมติ\nนามสกุล: ตัวอย่าง","สมมติ ตัวอย่าง"],
 ["บัตรประชาชน\nชื่อ: นาย สมมติ\nที่อยู่ สงขลา\nนามสกุล: ตัวอย่าง","นาย สมมติ ตัวอย่าง"],
 ["ด็อกเตอร์ สมมติ ตัวอย่าง","ด็อกเตอร์ สมมติ ตัวอย่าง"],
 ["บัตรประชาชน\nวันหมดอายุ 2030\nราชอาณาจักรไทย",""]
];
for(const [raw,expected] of cases)assert.equal(readVisitorName(raw).name,expected,raw);
assert.deepEqual(detectNamePrefix("รศ . ดร.สมมติ ตัวอย่าง"),{prefix:"รศ. ดร.",rest:"สมมติ ตัวอย่าง",found:true});
assert.equal(detectNamePrefix("ศิริพร ตัวอย่าง").found,false);
assert.equal(detectNamePrefix("คุณธรรม ใจดี").found,false);
for(const label of ["และชื่อสกุล","ชื่อตัวและชื่อสกุล","ชื่อตัว และ ชื่อสกุล"])assert.equal((await import("../card-ocr.js")).readCardText(label+" นาย สมชาย ตัวอย่าง").name,"นาย สมชาย ตัวอย่าง",label);
const {readVisitorName:readName}=await import("../card-ocr.js");
assert.match(readName("เลขประจำตัวประชาชน\nจ  ข้อ นางสมมติ...ตัวอย่าง......  ซี\nตำแหน่ง ครูชำนาญการพิเศษ\n(นายสมชาย ใจดี)").name,/^นาง ?สมมติ ตัวอย่าง$/);
assert.equal(readName("ครูชำนาญ ารพิเศษ").name,"");
assert.equal(readName("สมชาย ใจดี\nผู้ออกบัตร").name,"");
console.log("PASS",cases.length,"Thai prefix, labels, exact name spelling, bilingual, administrative noise and ambiguous examples");

// Mock the Tesseract worker API (not the recognition engine) to exercise flow,
// reuse of one capture, contrast refinement, angle selection, and disposal.
let made=[],calls=[],mode="11",terminated=0,pixelOutput;
globalThis.document={createElement(type){
 assert.equal(type,"canvas");
 const c={width:0,height:0,angle:0,enhanced:false,getContext(){return {
  drawImage(src){if(src.angle!==undefined&&c.angle===0)c.angle=src.angle},
  translate(){},rotate(r){c.angle=Math.round(r*180/Math.PI)},
  getImageData(){return {data:new Uint8ClampedArray([30,40,50,255,120,130,140,255,220,230,240,255])}},
  putImageData(d){c.enhanced=true;pixelOutput=d.data}
 }}};
 made.push(c);return c
}};
function result(name,confidence=90){
 return {data:{text:name,confidence,words:name.split(/\s+/).filter(Boolean).map((text,i)=>({text,confidence,bbox:{x0:10+i*50,y0:20,x1:45+i*50,y1:40}}))}};
}
function worker(response){
 globalThis.window={Tesseract:{async createWorker(langs,oem,options){
  assert.equal(langs,"tha+eng");assert.equal(oem,1);assert.match(options.langPath,/assets\/ocr-v1$/);assert.equal(options.gzip,true);assert.equal(options.cacheMethod,"none");
  return {async setParameters(p){mode=p.tessedit_pageseg_mode;assert.equal(p.preserve_interword_spaces,"1")},async recognize(c){calls.push({mode,angle:c.angle,enhanced:c.enhanced});return response(c,mode)},async terminate(){terminated++}};
 }}};
}
const card={width:1000,height:630};
worker((c,m)=>result("นาย สมมติ ตัวอย่าง"));
let r=await scanLocalText(card);
assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.deepEqual(calls.map(c=>c.mode),["11"]);assert.equal(calls[0].enhanced,false);
assert.equal(terminated,1);assert.ok(made.every(c=>c.width===0&&c.height===0));assert.equal(card.width,1000);

calls=[];
worker((c,m)=>c.angle===180?result("น . ส . สมมติ ตัวอย่าง",91):result("นายทะเบียน สงขลา",55));
r=await scanLocalText(card);assert.equal(r.angle,180);assert.equal(r.name,"น.ส. สมมติ ตัวอย่าง");assert.equal(terminated,2);assert.ok(calls.some(c=>c.angle===180));
calls=[];
worker((c,m)=>result(m==="11"?"นาย สมมติ ตัวอย่าง":m==="6"?"นาย สมมดิ ตัวอย่าง":"นาย สมมติ ตัวอย่าง",90));
r=await scanLocalText(card);assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.deepEqual(calls.map(c=>c.mode),["11"]);
calls=[];
worker((c,m)=>result(m==="11"?"นาย สมมติ ตัวอย่าง":m==="6"?"นาย สมมดิ ตัวอย่าง":"นาย สมมตี ตัวอย่าง",90));
r=await scanLocalText(card);assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.deepEqual(calls.map(c=>c.mode),["11"]);
calls=[];
worker(()=>result("นาย สมมติ ตัวอย่าง",40));
r=await scanLocalText(card);assert.equal(r.name,"");assert.equal(r.text,"");
assert.ok(made.every(c=>c.width===0&&c.height===0));
console.log("PASS first reliable OCR stops, rotated card, low confidence and canvas cleanup");

// A later pass error must not discard a valid first read.
calls=[];worker((c,m)=>{if(m==="6")throw Error("recognition failure");return result("นาย สมมติ ตัวอย่าง")});
r=await scanLocalText(card);assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.equal(r.code,"ok");
// Initialization error must trigger the alternate pinned runtime promptly.
let startups=0;
window.Tesseract.createWorker=async(langs,oem,opt)=>{startups++;if(startups===1){opt.errorHandler();return new Promise(()=>{})}return{async setParameters(){},async recognize(){return result("นาย สมมติ ตัวอย่าง")},async terminate(){}}};
r=await scanLocalText(card);assert.equal(startups,2);assert.equal(r.name,"นาย สมมติ ตัวอย่าง");
window.Tesseract.createWorker=async(langs,oem,opt)=>{opt.errorHandler();return new Promise(()=>{})};
r=await scanLocalText(card);assert.equal(r.code,"model_load_failed");assert.equal(r.name,"");
worker(()=>result("",0));r=await scanLocalText(card);assert.equal(r.code,"no_text");
const rows=nameRegions({lines:[{text:"ชือ นายสมมติ",bbox:{x0:300,y0:200,x1:600,y1:245}},{text:"นายทะเบียนจังหวัด สงขลา",bbox:{x0:200,y0:500,x1:900,y1:545}}]},1000,630);
assert.equal(rows.length,1);assert.ok(rows[0].width>=.4);
const rect={x:.05,y:.20,width:.27,height:.65};
const sides=textSideRegions(rect);assert.ok(sides.length>0&&sides[0].x>rect.x+rect.width);
console.log("PASS actual OCR field-label typo, model path, initialization fallback, explicit failure status, recoverable pass, name regions and portrait-safe text regions");

worker(()=>result("นาย สมมติ ตัวอย่าง",49));r=await scanLocalText(card);assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.equal(r.confirmedRepeat,true);assert.equal(r.code,"ok");console.log("PASS repeated moderate-confidence Thai name accepted without guessing");

const vertical={width:630,height:1000};
calls=[];worker(c=>c.angle===270?result("นาย สมมติ ตัวอย่าง",91):result("",0));
r=await scanLocalText(vertical);assert.equal(r.angle,270);assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.deepEqual(calls.map(c=>c.angle),[270]);assert.deepEqual(angles(vertical),[270,90,0,180]);
calls=[];worker(c=>c.angle===90?result("นาย สมมติ ตัวอย่าง",91):result("",0));
r=await scanLocalText(vertical);assert.equal(r.angle,90);assert.deepEqual([...new Set(calls.map(c=>c.angle))],[270,90]);
calls=[];worker((c,m)=>result(m==="11"?"นาย สมมติ ตัวอย่าง":"นาย สมมดิ ตัวอย่าง",49));
r=await scanLocalText(vertical);assert.equal(r.name,"");assert.ok(calls.some(c=>c.enhanced));
assert.ok(pixelOutput[0]===pixelOutput[1]&&pixelOutput[1]===pixelOutput[2]);assert.equal(pixelOutput[3],255);
let warmStarts=0;const beforeTerm=terminated;
window.Tesseract.createWorker=async()=>{warmStarts++;return {async setParameters(){},async recognize(){return result("นาย สมมติ ตัวอย่าง")},async terminate(){terminated++}}};
const warm=prepareLocalOcr();await new Promise(r=>setTimeout(r,0));assert.equal(warmStarts,1);
r=await scanLocalText(vertical,()=>{},{prepared:warm});assert.equal(r.name,"นาย สมมติ ตัวอย่าง");assert.equal(warmStarts,1);
warm.dispose();assert.equal(terminated,beforeTerm+1);
const cancelled=prepareLocalOcr();cancelled.dispose();await new Promise(r=>setTimeout(r,0));assert.equal(warmStarts,2);assert.equal(terminated,beforeTerm+2);
console.log("PASS right-facing card first, opposite fallback, weak disagreement rejected, warm worker reused once and cancelled cleanly");
